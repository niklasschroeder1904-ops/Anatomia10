#!/bin/bash
# the long recording: alles.sh <name> [threads]; takes the first line of plan.txt ("set voice", or "set voice nach" for the last round
# of nachlese.py) that is not in getan.txt yet and whose voice nobody works on, does it, goes on. Two of them side by side with two
# threads each are half as fast again as one with four. Can be stopped at any time (then rm laeuft-*)
cd "$(dirname "$0")"; me=$1; export FADEN=${2:-2} BAT=24; touch getan.txt; declare -A D=([F3]=rec.db [F5]=rec-F5.db [M1]=rec-M1.db); n=0
while true; do
  z=""; exec 9>plan.lock; flock 9
  while read -r k v x; do [ -e laeuft-$v ] && continue; z="$k $v${x:+ $x}"; echo "$me" > laeuft-$v; break; done < <(grep -vxFf getan.txt plan.txt)
  flock -u 9
  if [ -z "$z" ]; then [ -n "$(grep -vxFf getan.txt plan.txt | head -1)" ] && { sleep 10; continue; }; break; fi
  set -- $z; t0=$(date +%s); export REC=${D[$2]}; echo "$(date -u +%H:%M) $z beginnt"
  if [ "$3" = nach ]; then v/bin/python nachlese.py $1 $2 .08 -v 2>nl-$2.err >nl-$1-$2.log; r=$?; head -1 nl-$1-$2.log
  else v/bin/python aufnehmen.py $1 $2 2>&1 | grep --line-buffered -v -i warn; r=${PIPESTATUS[0]}; fi
  if [ "$r" = 0 ]; then echo "$z" >> getan.txt; echo "$(date -u +%H:%M) $z fertig nach $((($(date +%s)-t0)/60)) min"; else echo "FEHLER bei $z"; sleep 5; n=$((n+1)); fi
  rm -f laeuft-$2; [ $n -gt 4 ] && break
done; echo "$(date -u +%H:%M) $me alles fertig"
