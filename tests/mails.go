// the confirmation mail as the server makes it from supabase/mails: every language, what older versions of the app send along, and
// nothing at all. The subject begins with the code (so it is in the phone's notification), the code stands alone in its line and is
// the only number of the mail (so the phone finds it).   go run tests/mails.go     OUT=folder: writes the mails there
package main

import (
	"bytes"
	"fmt"
	"html"
	"html/template"
	"os"
	"regexp"
	"strings"
	text "text/template"
)

const code, link = "482913", "https://example.org/auth/v1/verify?token=pkce_0a1b2c&type=signup&redirect_to=https://example.org/"

var ok, failed int

func check(what string, good bool, got ...any) {
	if good {
		ok++
		return
	}
	failed++
	fmt.Println("FAILED", what, got)
}

func read(name string) string {
	for _, dir := range []string{"supabase/mails/", "../supabase/mails/"} {
		if b, e := os.ReadFile(dir + name); e == nil {
			return strings.TrimRight(string(b), "\n")
		}
	}
	panic("not found: " + name)
}

func main() {
	subject, body := read("confirm-sign-up.subject.txt"), read("confirm-sign-up.html")
	check("the subject is one line", !strings.Contains(subject, "\n"))
	type user struct {
		name, as string
		data     map[string]any
	}
	langs := []string{"de", "en", "es", "fr", "it", "pl", "sv", "nb"}
	users := []user{}
	for _, l := range langs {
		old := l
		if strings.Contains("fr it pl", l) {
			old = "en"
		}
		users = append(users, user{l, l, map[string]any{"ui": l, "lang": old, "nickname": "<b>Lisa 77</b>", "grp": nil, "public": false}})
	}
	users = append(users,
		user{"an older version of the app, only lang", "sv", map[string]any{"lang": "sv", "nickname": "Lisa"}},
		user{"nothing known of the language", "de", map[string]any{"nickname": "Lisa"}},
		user{"no data at all", "de", nil},
		user{"a language the app does not have", "de", map[string]any{"ui": "xx", "lang": "xx"}},
		user{"rubbish instead of a language", "de", map[string]any{"ui": map[string]any{"a": 1}, "lang": 5}},
	)
	first := map[string][2]string{}
	tag, number := regexp.MustCompile(`(?s)<[^>]*>`), regexp.MustCompile(`[0-9]+`)
	for _, u := range users {
		data := map[string]any{"SiteURL": "https://example.org", "ConfirmationURL": link, "Email": "lisa.beispiel@example.org", "Token": code, "TokenHash": "pkce_0a1b2c", "RedirectTo": "https://example.org/", "Data": u.data}
		var s, t, b bytes.Buffer
		ps, e1 := template.New("s").Parse(subject)
		pt, e2 := text.New("t").Parse(subject)
		pb, e3 := template.New("b").Parse(body)
		if e1 != nil || e2 != nil || e3 != nil {
			check(u.name+": can be read", false, e1, e2, e3)
			continue
		}
		e1, e2, e3 = ps.Execute(&s, data), pt.Execute(&t, data), pb.Execute(&b, data)
		check(u.name+": no error", e1 == nil && e2 == nil && e3 == nil, e1, e2, e3)
		sub, mail := s.String(), b.String()
		check(u.name+": the subject begins with the code and is short enough for a notification", strings.HasPrefix(sub, code+" ") && len([]rune(sub)) <= 55 && sub == t.String(), sub, t.String())
		lines := []string{}
		for _, l := range strings.Split(html.UnescapeString(tag.ReplaceAllString(strings.ReplaceAll(mail, "<br>", "\n"), "")), "\n") {
			if l = strings.TrimSpace(l); l != "" {
				lines = append(lines, l)
			}
		}
		check(u.name+": the code is the second line and stands alone", len(lines) == 6 && lines[1] == code && strings.HasSuffix(lines[0], ":"), lines)
		check(u.name+": no other number in it", len(number.FindAllString(strings.Join(lines, " "), -1)) == 1, lines)
		check(u.name+": the link once", strings.Count(mail, "<a ") == 1 && strings.Contains(html.UnescapeString(mail), `href="`+link+`"`), mail)
		check(u.name+": nothing left of the template, nothing of the user", !regexp.MustCompile(`\{\{|\}\}|no value|ZgotmplZ|Lisa|map\[`).MatchString(sub+mail), sub, mail)
		if f, seen := first[u.as]; seen {
			check(u.name+": the same mail as in "+u.as, f == [2]string{sub, mail}, sub)
		} else {
			for l, f := range first {
				check(u.name+": other words than in "+l, f[0] != sub && f[1] != mail, sub)
			}
			first[u.as] = [2]string{sub, mail}
		}
		if out := os.Getenv("OUT"); out != "" && u.name == u.as {
			os.WriteFile(out+"/mail-"+u.name+".html", []byte("<!DOCTYPE html><meta charset=utf-8><meta name=viewport content='width=device-width'><title>"+html.EscapeString(sub)+"</title>"+mail), 0o644)
		}
	}
	fmt.Println(ok, "ok,", failed, "failed")
	if failed > 0 {
		os.Exit(1)
	}
}
