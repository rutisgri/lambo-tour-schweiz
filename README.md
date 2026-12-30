# Lambo Tour Schweiz

**Download für Android (ab 8.0):** [neueste APK](https://github.com/rutisgri/lambo-tour-schweiz/releases/latest)

3D-Fahrspiel für Android und Browser: Mit dem Huracán STO durch eine verkleinerte Schweiz fahren, aussteigen und in andere am Strassenrand parkierte Lamborghini, Ferrari und Bugatti einsteigen.

- 19 Orte von Genf bis St. Moritz, rund 90 km Strassen, Pässe, Seen, Viadukte und Lawinengalerien. Das Gelände beruht auf einem echten Höhenmodell (Massstab etwa 1:30, Höhen etwa 1:14).
- Zehn Autos: Lamborghini Huracán STO, Revuelto, Aventador SVJ, Countach LPI 800-4, Temerario, Urus Performante, Ferrari SF90 Stradale und F40, Bugatti Chiron und Veyron 16.4.
- Kameras: hinten, weit oben, Cockpit, Haube.

## Im Browser starten

```sh
npm install
mkdir -p vendor && cp node_modules/three/build/three.module.js node_modules/three/build/three.core.js vendor/
npx http-server .   # oder ein anderer lokaler Webserver
```

Tastatur: Pfeile oder WASD, `C` Kamera, `F` ein- und aussteigen, Leertaste Handbremse, `M` Karte, `H` Hupe.

## Android-App bauen

```sh
sudo apt-get install aapt apksigner zipalign dalvik-exchange libandroid-23-java
KEYSTORE=/pfad/zum/schluessel.keystore KEYPASS=... sh android/build.sh
```

Die APK liegt danach unter `android/build/LamboTourSchweiz.apk`.

## Aufbau

| Datei | Inhalt |
| --- | --- |
| `src/main.js` | Start, Spielablauf, Kameras, Ein- und Aussteigen |
| `src/cars.js`, `src/carbody.js` | Automodelle und Karosserie-Modellierer |
| `src/world.js`, `src/terrain.js` | Höhenmodell, Strassennetz, Gelände |
| `src/roadmesh.js`, `src/city.js`, `src/flora.js` | Strassen, Häuser und Wahrzeichen, Wälder |
| `src/vehicle.js`, `src/actors.js`, `src/audio.js` | Fahrphysik, Figur und Verkehr, Klang |
| `tools/prep.py` | erzeugt `src/data/world.js` aus den Kartendaten |
| `android/` | Android-Hülle und Bauskript |

## Daten und Rechte

Höhen: [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) (Mapzen/AWS, u. a. SRTM und EU-DEM). Seen und Grenze: Natural Earth. 3D-Engine: three.js (MIT).
Inoffizielles Fanprojekt, nicht mit Automobili Lamborghini, Ferrari oder Bugatti verbunden. Lamborghini, Ferrari, Bugatti und die Modellnamen sind Marken ihrer Inhaber.
