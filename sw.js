const CACHE = "anatomia-v195";
const CORE = ["./", "./index.html", "./supabase.js", "./i18n-en.js", "./i18n-es.js", "./i18n-sv.js", "./i18n-nb.js", "./names-en.js", "./names-es.js", "./names-sv.js", "./names-nb.js", "./manifest.webmanifest", "./icon-180.png", "./icon-512.png", "./fig2-f-alle.jpg", "./fig2-f-alle-a.png"];
const EXTRA = ["./fig2-f-organe.jpg", "./fig2-f-organe-a.png", "./fig2-b-alle.jpg", "./fig2-b-alle-a.png", "./fig2-f-knochen.jpg", "./fig2-f-knochen-a.png", "./fig2-f-muskeln.jpg", "./fig2-f-muskeln-a.png", "./fig2-f-gefaesse.jpg", "./fig2-f-gefaesse-a.png", "./fig2-f-nerven.jpg", "./fig2-f-nerven-a.png", "./fig2-b-organe.jpg", "./fig2-b-organe-a.png", "./fig2-b-knochen.jpg", "./fig2-b-knochen-a.png", "./fig2-b-muskeln.jpg", "./fig2-b-muskeln-a.png", "./fig2-b-gefaesse.jpg", "./fig2-b-gefaesse-a.png", "./fig2-b-nerven.jpg", "./fig2-b-nerven-a.png", "./fig4-f-alle.jpg", "./fig4-f-alle-a.png", "./fig4-b-alle.jpg", "./fig4-b-alle-a.png", "./fig4-f-organe.jpg", "./fig4-f-organe-a.png", "./fig4-f-knochen.jpg", "./fig4-f-knochen-a.png", "./fig4-f-muskeln.jpg", "./fig4-f-muskeln-a.png", "./fig4-f-gefaesse.jpg", "./fig4-f-gefaesse-a.png", "./fig4-f-nerven.jpg", "./fig4-f-nerven-a.png", "./fig4-b-organe.jpg", "./fig4-b-organe-a.png", "./fig4-b-knochen.jpg", "./fig4-b-knochen-a.png", "./fig4-b-muskeln.jpg", "./fig4-b-muskeln-a.png", "./fig4-b-gefaesse.jpg", "./fig4-b-gefaesse-a.png", "./fig4-b-nerven.jpg", "./fig4-b-nerven-a.png", "./1101_Biceps_Muscle.jpg", "./1105_Anterior_and_Posterior_Views_of_Muscles.jpg", "./1106_Front_and_Side_Views_of_the_Muscles_of_Facial_Expressions.jpg", "./1107_The_Extrinsic_Eye_Muscles.jpg", "./1108_Muscle_that_Move_the_Lower_Jaw.jpg", "./1109_Muscles_that_Move_the_Tongue.jpg", "./1110_Muscle_of_the_Anterior_Neck.jpg", "./1111_Posterior_and_Side_Views_of_the_Neck.jpg", "./1112_Muscles_of_the_Abdomen.jpg", "./1113_The_Diaphragm.jpg", "./1114_Thorax.jpg", "./1115_Muscles_of_the_Pelvic_Floor.jpg", "./1116_Muscle_of_the_Perineum.jpg", "./1117_Muscles_of_the_Neck_and_Back.jpg", "./1118_Muscles_that_Position_the_Pectoral_Girdle.jpg", "./1119_Muscles_that_Move_the_Humerus.jpg", "./1120_Muscles_that_Move_the_Forearm.jpg", "./1121_Intrinsic_Muscles_of_the_Hand.jpg", "./1122_Gluteal_Muscles_that_Move_the_Femur.jpg", "./1123_Muscles_of_the_Leg_that_Move_the_Foot_and_Toes.jpg", "./1124_Intrinsic_Muscles_of_the_Foot.jpg", "./1204_Optic_Nerve_vs_Optic_Tract.jpg", "./1302_Brain_Vesicle_DevN.jpg", "./1305_CerebrumN.jpg", "./1306_Lobes_of_Cerebral_CortexN.jpg", "./1307_Brodmann_Areas.jpg", "./1308_Frontal_Section_Basal_Nuclei.jpg", "./1310_Diencephalon.jpg", "./1311_Brain_Stem.jpg", "./1312_CerebellumN.jpg", "./1313_Spinal_Cord_Cross_Section.jpg", "./1314_Circle_of_WillisN.jpg", "./1315_Brain_Sinuses.jpg", "./1316_Meningeal_LayersN.jpg", "./1317_CFS_Circulation.jpg", "./1319_Nerve_StructureN.jpg", "./1320_The_Cranial_Nerves.jpg", "./1321_Spinal_Nerve_Plexuses.jpg", "./1403_Olfaction.jpg", "./1404_The_Structures_of_the_Ear.jpg", "./1406_Cochlea.jpg", "./1410_Equilibrium_and_Semicircular_Canals.jpg", "./1411_Eye_in_The_Orbit.jpg", "./1412_Extraocular_Muscles.jpg", "./1413_Structure_of_the_Eye.jpg", "./1417_Ascending_Pathways_of_Spinal_Cord.jpg", "./1420_Optical_Fields.jpg", "./1426_Corticospinal_Pathway.jpg", "./1511_The_Limbic_Lobe.jpg", "./1604_Types_of_Cortical_Areas-02.jpg", "./1605_Brocas_and_Wernickes_Areas-02.jpg", "./1610_Muscles_Controlled_by_the_Accessory_Nerve-02.jpg", "./1611_Dermatomes-02.jpg", "./1612_Cerebellar_Peduncles-02.jpg", "./1613_Major_Regions_of_the_Cerebellum-02.jpg", "./1615_Locations_Spinal_Fiber_Tracts.jpg", "./1801_The_Endocrine_System.jpg", "./1806_The_Hypothalamus-Pituitary_Complex.jpg", "./1811_The_Thyroid_Gland.jpg", "./1814_The_Parathyroid_Glands.jpg", "./1818_The_Adrenal_Glands.jpg", "./1820_The_Pancreas.jpg", "./2001_Heart_Position_in_ThoraxN.jpg", "./2004_Heart_Wall.jpg", "./2005_Surface_Anatomy_of_the_Heart.jpg", "./2006_Heart_Musculature.jpg", "./2008_Internal_Anatomy_of_the_HeartN.jpg", "./2009_Congenital_Heart_Defects.jpg", "./2010_Chordae_Tendinae_Papillary_Muscles.jpg", "./2011_Heart_Valves.jpg", "./2014ab_Coronary_Blood_Vessels.jpg", "./2018_Conduction_System_of_Heart.jpg", "./2023_ECG_Tracing_with_Heart_ContractionN.jpg", "./2030_Stethoscope_Placement.jpg", "./2101_Blood_Flow_Through_the_Heart.jpg", "./2102_Comparison_of_Artery_and_Vein.jpg", "./2110_Pulse_Sites.jpg", "./2119_Pulmonary_Circuit.jpg", "./2120_Major_Systemic_Artery.jpg", "./2121_Aorta.jpg", "./2122_Common_Carotid_Artery_v2.jpg", "./2123_Arteries_of_the_Brain.jpg", "./2124_Thoracic_Abdominal_Arteries.jpg", "./2127_Thoracic_Upper_Limb_Arteries.jpg", "./2129ab_Lower_Limb_Arteries_Anterior_Posterior.jpg", "./2131_Major_Systematic_Veins.jpg", "./2132_Thoracic_Abdominal_Veins.jpg", "./2133_Head_and_Neck_Veins.jpg", "./2134_Thoracic_Upper_Limb_Veins.jpg", "./2136ab_Lower_Limb_Veins_Anterior_Posterior.jpg", "./2138_Hepatic_Portal_Vein_System.jpg", "./2139_Fetal_Circulation.jpg", "./2201_Anatomy_of_the_Lymphatic_System.jpg", "./2203_Lymphatic_Trunks_and_Ducts_System.jpg", "./2206_The_Location_Structure_and_Histology_of_the_Thymus.jpg", "./2207_Structure_and_Histology_of_a_Lymph_Node.jpg", "./2208_Spleen.jpg", "./2209_Location_and_History_of_Tonsils.jpg", "./2301_Major_Respiratory_Organs.jpg", "./2302_External_Nose.jpg", "./2303_Anatomy_of_Nose-Pharynx-Mouth-Larynx.jpg", "./2305_Divisions_of_the_Pharynx.jpg", "./2306_The_Larynx.jpg", "./2307_Cartilages_of_the_Larynx.jpg", "./2308_The_Trachea.jpg", "./2309_The_Respiratory_Zone.jpg", "./2312_Gross_Anatomy_of_the_Lungs.jpg", "./2313_The_Lung_Pleurea.jpg", "./2401_Components_of_the_Digestive_System.jpg", "./2402_Layers_of_the_Gastrointestinal_Tract.jpg", "./2403_The_PeritoneumN.jpg", "./2406_Structures_of_the_Mouth.jpg", "./2407_Tongue.jpg", "./2408_Salivary_Glands.jpg", "./2409_Tooth.jpg", "./2410_Permanent_and_Deciduous_TeethN.jpg", "./2411_Pharynx.jpg", "./2412_The_Esophagus.jpg", "./2414_Stomach.jpg", "./2417_Small_IntestineN.jpg", "./2420_Large_Intestine.jpg", "./2422_Accessory_Organs.jpg", "./2423_Microscopic_Anatomy_of_Liver.jpg", "./2424_Exocrine_and_Endocrine_Pancreas.jpg", "./2425_Gallbladder.jpg", "./2433_Teniae_Coli_Haustra_Epiploic_Appendage.jpg", "./2602_Female_Urethra.jpg", "./2603_Male_Urethra_N.jpg", "./2604_Nerves_Innervating_the_Urinary_SystemN.jpg", "./2605_The_Bladder.jpg", "./2608_Kidney_Position_in_Abdomen.jpg", "./2610_The_Kidney.jpg", "./2611_Blood_Flow_in_the_Nephron.jpg", "./2612_Blood_Flow_in_the_Kidneys.jpg", "./2806_Ovaries_Uterine_Tubes_and_Uterus.jpg", "./2809_Anatomy_of_the_Breast.jpg", "./602_Bone_Markings.jpg", "./603_Anatomy_of_a_Long_Bone.jpg", "./612_Types_of_Fractures.jpg", "./621_Anatomy_of_a_Flat_Bone.jpg", "./700_Lateral_View_of_Skull-01.jpg", "./701_Axial_Skeleton-01.jpg", "./702_Newborn_Skull-01.jpg", "./704_Skull-01.jpg", "./705_Lateral_View_of_Skull-01.jpg", "./706_Sagittal_Section_of_Skull-01.jpg", "./707_Superior-Inferior_View_of_Skull_Base-01.jpg", "./708_Temporal_Bone.jpg", "./709_Sphenoid_Bone.jpg", "./710_Ethmoid_Bone.jpg", "./711_Maxilla.jpg", "./712_Hyoid_Bone.jpg", "./713_Bones_Forming_Orbit.jpg", "./714_Bone_of_Nasal_Cavity.jpg", "./715_Vertebral_Column.jpg", "./716_Intervertebral_Disk.jpg", "./717_Abnormal_Curves_of_Vertebral_Column.jpg", "./718_Vertebra.jpg", "./719_Thoracic_Vertebra.jpg", "./720_Sacrum_and_Coccyx.jpg", "./721_Rib_Cage.jpg", "./723_Cervical_Vertebrae.jpg", "./724_Paranasal_Sinuses.jpg", "./725_Lumbar_Vertebrae.jpg", "./726_Mandible.jpg", "./727_Cranial_Fossae.jpg", "./728_Herniated_Disk.jpg", "./729_Ligaments_of_Vertebral_Column.jpg", "./730_Posterior_View_Skull.jpg", "./731_Nasal_Cavity.jpg", "./732_Thoracic_Vertebra_and_Rib.jpg", "./801_Appendicular_Skeleton.jpg", "./802_Pectoral_Girdle.jpg", "./803_The_Scapula.jpg", "./804_Humerus_and_Elbow.jpg", "./805_Ulna_and_Radius.jpg", "./806_Hand_and_Wrist.jpg", "./807_Pelvis.jpg", "./808_Hip_Bone.jpg", "./809_Male_Female_Pelvic_Girdle.jpg", "./810_Femur_and_Patella.jpg", "./811_Tibia_and_fibula.jpg", "./812_Bones_of_the_Foot.jpg", "./815_The_Carpal_Tunnel.jpg", "./817_Ligaments_of_Pelvis.jpg", "./901_Skull_Sutures.jpg", "./905_The_Newborn_Skull.jpg", "./907_Synovial_Joints.jpg", "./908_Bursa.jpg", "./909_Types_of_Synovial_Joints.jpg", "./912_Atlantoaxial_Joint.jpg", "./913_Tempomandibular_Joint.jpg", "./914_Shoulder_Joint.jpg", "./915_Elbow_Joint.jpg", "./916_Hip_Joint.jpg", "./917_Knee_Joint.jpg", "./918_Knee_Injury.jpg", "./919_Ankle_Feet_Joints.jpg", "./abdm.glb", "./ankleb.glb", "./armb.glb", "./atem3d.glb", "./auge3d.glb", "./backm.glb", "./bauch3d.glb", "./calfm.glb", "./diaphragm.glb", "./facem.glb", "./footb.glb", "./footm.glb", "./forearmm.glb", "./gefarm.glb", "./gefbein.glb", "./gefkopf.glb", "./gefrumpf.glb", "./gehirn3d.glb", "./handb.glb", "./handm.glb", "./herz3d.glb", "./hipb.glb", "./kneeb.glb", "./legb.glb", "./maennl3d.glb", "./neckm.glb", "./pelvicm.glb", "./shoulderb.glb", "./shoulderm.glb", "./skull.glb", "./spine.glb", "./thighb.glb", "./thighf.glb", "./thoraxb.glb", "./upperarmm.glb", "./vertebra.glb"];
const fillExtra = async () => {
  const c = await caches.open(CACHE);
  for (let i = 0; i < EXTRA.length; i += 8) {
    const batch = EXTRA.slice(i, i + 8);
    const missing = [];
    for (const u of batch) if (!(await c.match(u))) missing.push(u);
    if (missing.length) { try { await c.addAll(missing); } catch (err) {} }
  }
};
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    const keep = await caches.open(CACHE);
    for (const k of await caches.keys()) {
      if (k === CACHE) continue;
      // carry images and models over from the old cache so nothing is downloaded twice
      const old = await caches.open(k);
      for (const req of await old.keys()) {
        // (the recorded names of earlier versions are not carried over: they go with the old cache)
        const path = new URL(req.url).pathname;
        if (/\.(jpg|png|glb)$/i.test(path) && !(await keep.match(req))) {
          const res = await old.match(req);
          if (res) await keep.put(req, res);
        }
      }
      await caches.delete(k);
    }
    await self.clients.claim();
    fillExtra();
  })());
});
const isPage = (req) => req.mode === "navigate" || /\/(index\.html)?$/.test(new URL(req.url).pathname) || /sw\.js$|manifest\.webmanifest$/.test(new URL(req.url).pathname);
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  // other sites (the account's server) answer themselves: never from the cache, never into it
  if (new URL(e.request.url).origin !== self.location.origin) return;
  if (isPage(e.request)) {
    // network first for the app itself so updates show up right away; cache when offline
    e.respondWith(fetch(e.request, { cache: "no-store" }).then((res) => {
      if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
      return res;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }).then((hit) => hit || caches.match("./index.html"))));
    return;
  }
  // a script file asked for by a page of another version (?v=, during an update: the page came from the network):
  // from the network too, so that it fits the page; this cache's older copy only offline
  const v = new URL(e.request.url).searchParams.get("v");
  if (v && v !== CACHE) {
    e.respondWith(fetch(e.request).catch(() => caches.match(e.request, { ignoreSearch: true }).then((hit) => hit || Response.error())));
    return;
  }
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((hit) => hit || fetch(e.request).then((res) => {
    if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
    return res;
  }).catch(() => caches.match("./index.html"))));
});
