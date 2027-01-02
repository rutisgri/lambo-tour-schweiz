# Lambo Tour Schweiz

**Download für Android (ab 8.0):** [neueste APK](https://github.com/rutisgri/lambo-tour-schweiz/releases/latest)

3D-Fahrspiel für Android und Browser: Mit dem Huracán STO durch eine verkleinerte Schweiz fahren, aussteigen und in andere am Strassenrand parkierte Lamborghini, Ferrari und Bugatti einsteigen.

- 19 Orte von Genf bis St. Moritz, rund 90 km Strassen, Pässe, Seen, Viadukte und Lawinengalerien. Das Gelände beruht auf einem echten Höhenmodell (Massstab etwa 1:30, Höhen etwa 1:14).
- Zehn Autos: Lamborghini Huracán STO, Revuelto, Aventador SVJ, Countach LPI 800-4, Temerario, Urus Performante, Ferrari SF90 Stradale und F40, Bugatti Chiron und Veyron 16.4.
- Zwölf Rennstrecken im Massstab 1:1 mit Rennen gegen bis zu sieben Computergegner: Nürburgring GP, Nordschleife, Spa-Francorchamps, Monza, Silverstone, Hockenheimring, Red Bull Ring, Imola, Barcelona, Zandvoort, Interlagos und Austin. Runden, Zahl und Stärke der Gegner sind wählbar, ohne Gegner ist freies Training auf Zeit möglich.
- Zusammen im WLAN: Bis zu vier Handys fahren Rennen gegeneinander oder frei durch die Schweiz. Ein Handy eröffnet das Spiel, die anderen finden es im gleichen WLAN oder am Hotspot. Kein Server, kein Internet.
- Fliegen: fünf Flughäfen (Zürich, Genf, Basel, Bern, St. Gallen) mit Pilatus PC-24, F/A-18 Hornet und Helikopter H125, dazu Helikopterplätze in Lugano, Zermatt, St. Moritz und Interlaken. Einsteigen, abheben, landen und mit Auto, Jet oder Helikopter weiter, auch im WLAN-Spiel.
- Aussehen der Figur: Kleider, Farben, Haare, Kopfbedeckung und Hautton in den Einstellungen wählen, mit Vorschau. Mitspieler im WLAN sehen es.
- Motorräder, Fahrräder und Skateboards: acht Modelle stehen in den Orten auf dem Trottoir und an den Strassen. Mit Schräglage, Treten, Abstossen und Sprüngen. Auf dem Motorrad kann im WLAN-Spiel jemand mitfahren.
- Schnellboote: 36 Bootsstege an 15 Seen, mindestens zwei pro See, jeder mit eigener Zufahrtsstrasse. An jedem Steg liegen zwei Modelle. Über die Karte zum Steg reisen, einsteigen, über den See fahren und an einem Steg oder am Ufer aussteigen. Auch mit Beifahrer und bei Räuber und Polizist.
- Bahn: 22 zweigleisige Linien verbinden alle 19 Orte, 42 km mit Viadukten, Tunneln und 47 Bahnübergängen mit Schranken. In jedem Bahnhof steht ein Zug (InterCity, Regionalzug oder Bergbahn). Einsteigen, selber fahren und bremsen, Weichen stellen, mit «Halt» am nächsten Bahnhof von selbst anhalten, Richtung wechseln und aussteigen. Im WLAN fährt jemand, die anderen sitzen am Fenster.
- Skigebiete: Zermatt, Saas-Fee, St. Moritz, Andermatt, Grindelwald, Verbier, Lenzerheide, Engelberg und Toggenburg mit 21 Pisten, 9 Gondelbahnen und 6 Skiliften. Ski am Skiständer anschnallen, mit Gondel oder Bügel hinauf, jederzeit aussteigen (aus der Gondel wird man abgeseilt) und hinunterfahren. Auf 15 Pisten Skirennen: Die Zeit läuft ab der Tür des Starthäuschens bis ins Ziel, ein verpasstes Tor stoppt sie als Fehlversuch. Bestzeit und Medaillen, im WLAN mit gemeinsamem Start und Rangliste.
- Karte: mit zwei Fingern zoomen, mit einem Finger schieben. Symbole weichen einander aus, nah dran sieht man jede Strasse und jedes Haus (`src/map.js`). Beim Hineinzoomen erscheinen über 200 Gipfel mit Name und echter Höhe über Meer, die höchsten zuerst und nur wo Platz ist (`src/gipfel.js`, erzeugt von `tools/gipfel.py`).
- Riesenslalom: auf 15 Pisten stehen rote und blaue Tore, auch ohne Rennen. Stangen kippen weg und richten sich wieder auf.
- Pistenfahrzeuge: an jeder Tal- und Bergstation steht eines. Einsteigen, auf Raupen auch steile Hänge hinauf, «Fräse heben» und «Fräse senken». Hinter dem Fahrzeug entsteht frisch präparierte Piste, auf der Ski schneller und ruhiger laufen. Im WLAN sehen alle die Spur, und jemand kann mitfahren.
- Eisstadion Chur: am westlichen Stadtrand in der Oberen Au, auf der Karte antippbar. Hineingehen und «Eishockey spielen» antippen. Drei Feldspieler und ein Torhüter je Mannschaft, drei Stufen, 3, 5 oder 10 Minuten oder ohne Zeit, bei Gleichstand Verlängerung. «Schuss» halten und loslassen, «Pass» spielt zum markierten Mitspieler, ohne Puck «Check» und «Pass rufen». Kamera zum Tor, von der Seite oder aus eigenen Augen. Im WLAN über «Zusammen im WLAN», «Eishockey in Chur» Mannschaften wählen und gegeneinander spielen; freie Plätze spielt der Computer, in ein laufendes Spiel kann man einsteigen.
- Fussballstadion Schaffhausen: am nordöstlichen Stadtrand in Herblingen, auf der Karte antippbar. Hineingehen und «Fussball spielen» antippen. Fünf Feldspieler und ein Torhüter je Mannschaft, mit Einwurf, Eckball und Abstoss, ohne Abseits und Fouls. Stufen, Spielzeit, Steuerung und WLAN wie beim Eishockey; nachts brennt das Flutlicht.
- Tennisanlage Basel: Sandplatz am östlichen Stadtrand, auf der Karte antippbar. Hineingehen und «Tennis spielen» antippen. Einzel oder Doppel, bis 3 Spiele, ein Satz, zwei Gewinnsätze oder nur Tie-Break, mit Einstand, Vorteil, zweitem Aufschlag und Seitenwechsel. Vor dem Ball «Schlag» drücken: geschlagen wird im richtigen Moment, mit dem Regler zielt man, länger halten gibt mehr Kraft. «Lob» spielt hoch, mit dem Regler nach hinten einen Stoppball. Computergegner in drei Stufen, im WLAN gegeneinander oder miteinander.
- Schachplatz Zürich: grosses Brett mit mannshohen Figuren in der Stadt, auf der Karte antippbar. Eigene Figur antippen, dann das Zielfeld. Gegen den Computer in vier Stärken, zu zweit am gleichen Handy oder im WLAN, mit allen Regeln (Rochade, en passant, Umwandlung, Patt).
- Basketballplatz Freiburg: Freiwürfe trainieren, auf der Karte antippbar. Mit dem Regler zielen, «Wurf» halten und im grünen Bereich loslassen. Drei Stufen, Training ohne Ende mit Rekord in Folge oder 5, 10 und 20 Würfe; im WLAN der Reihe nach gegeneinander, bei Gleichstand mit Stechen.
- Versteckte Autos: ein Koenigsegg Jesko und ein Maserati MC20 stehen in zwei zufälligen Städten, bei jedem Spielstart woanders und nicht auf der Karte. Wer einen findet, kann damit fahren. Im WLAN stehen sie bei allen am gleichen Ort.
- Rhein: fliesst nach echten Flussdaten von Chur in den Bodensee, durch den Seerhein in den Untersee und weiter über Schaffhausen bis Basel, mit Brücken für Strasse und Bahn. Bei Neuhausen stürzt er über den Rheinfall, mit Felsen, Gischt und Rauschen, Schloss Laufen und einer Aussichtsterrasse (auf der Karte antippbar). Unterhalb liegen zwei Schnellboote, mit denen man bis Basel fahren kann.
- Munot in Schaffhausen zum Hineingehen: Tor, Gewölbehalle, gewendelte Rampe im Turm und Zinne mit Blick auf Stadt und Rhein (`src/munot.js`, `src/munotgeo.js`)
- Löhningen SH nach echtem Ortsplan mit Rebberg und einem begehbaren Haus
- Bogenschiessplatz in Luzern: 18, 30, 50 und 70 m mit echten Auflagen, Wind und Zielbild, als Training, auf Punkte oder als Duell in Sätzen gegen Computer und abwechselnd im WLAN
- Bobbahn in St. Moritz: 1.1 km Eiskanal mit 14 Kurven, 2er- und 4er-Bob, anschieben im Takt, einsteigen, lenken und bremsen. Zeit vom Start bis ins Ziel mit drei Zwischenzeiten, gegen Computer-Bobs oder im WLAN zusammen im gleichen Bob oder nacheinander
- Drei Kristallhöhlen am Grimsel, am Gotthard und im Mattertal: rund 200 m tief in den Berg, mit Abzweigungen, Hallen und einem Höhlensee, voller Bergkristall, Rauchquarz oder Amethyst. Am Eingang gibt es Helme mit Lampen, ohne sie ist es stockdunkel. In jeder Höhle sind 24 besondere Kristalle zum Sammeln versteckt, ein Plan zeigt die begangenen Gänge und den Weg zum Ausgang. Im WLAN sucht man gemeinsam
- Verzasca-Staumauer im Tessin: 150 m hohe Bogenmauer mit Stausee und Schlucht, über eine Strasse mit drei Kehren ab Bellinzona erreichbar. Zu Fuss über die Krone zur Plattform gehen und Bungy springen, kopfvoran, rückwärts oder mit Salto, auch mit Sicht aus eigenen Augen. Im WLAN sehen die anderen den Sprung, vier können gleichzeitig springen
- Skisprungschanze in Engelberg nach dem Vorbild der Titlis-Schanze (K 125, HS 140): Anlauf, Absprung, Haltung in der Luft, Landung, Noten und Wind, als Training, gegen Computer oder abwechselnd im WLAN
- Eigernordwand als Kletterer: 23 Stände nach der Heckmair-Route, Seil, Sicherungen, Stürze, allein mit Computerpartner oder als Seilschaft im WLAN
- Haus in Löhningen mit Parkhaus darunter: alle 12 Autos der Karte stehen bereit, über Rampe und Garagentor geht es auf die Strasse, auch zusammen im WLAN
- Limmat: fliesst aus dem Zürichsee mitten durch Zürich, durch die Enge bei Baden in die Aare und mit ihr in den Rhein. Mit dem Schnellboot vom See bis zum Rhein durchgehend befahrbar.
- Traktoren: stehen an den Feldern, auf der Karte antippbar. Einsteigen, «Pflug senken» oder «Mähwerk senken» und in Bahnen fahren. Oben links steht, wie viel vom Feld fertig ist. Die bearbeitete Fläche bleibt sichtbar, auch für alle im WLAN.
- Quads: bei jeder Stadt stehen zwei auf der Wiese, auf der Karte antippbar. Sie fahren quer durchs Gelände und springen über Kuppen, mit «Drift» rutscht das Heck. In den Skigebieten stehen Raupenquads, die im Schnee jeden Hang hinaufkommen. Im WLAN kann jemand hinten mitfahren.
- Pferde: elf Weiden mit je vier Pferden, auf der Karte antippbar. Hingehen und «Aufsitzen». «Schneller» steigert Schritt, Trab und Galopp, «Langsamer» bremst, «Sprung» setzt über den Zaun. Absteigen geht überall.
- Zu zweit unterwegs: Im WLAN-Spiel kann ein Mitspieler als Beifahrer ins gleiche Auto oder Fluggerät steigen. In der Luft können beide mit dem Fallschirm abspringen; springt der Pilot, übernimmt der Beifahrer.
- Räuber und Polizist (WLAN-Spiel, wahlweise): Die Räuber fliehen mit der Beute, die Polizei fängt sie durch Berühren, bevor die Zeit abläuft. Auf Wunsch können sich Räuber alle 5 Minuten für 30 Sekunden von der Karte und aus der Richtungsanzeige der Polizei nehmen.
- Zu Fuss drei Ansichten: frei, immer von hinten, eigene Augen mit sichtbaren Armen.
- Kameras: hinten, weit oben, Cockpit, Haube oder Nase.

## Im Browser starten

```sh
npm install
mkdir -p vendor && cp node_modules/three/build/three.module.js node_modules/three/build/three.core.js vendor/
npx http-server .   # oder ein anderer lokaler Webserver
```

Tastatur: Pfeile oder WASD, `C` Kamera, `F` ein- und aussteigen, Leertaste Handbremse, `M` Karte, `H` Hupe. Im Flugzeug und Helikopter: `W` mehr Schub oder steigen, `S` weniger Schub, bremsen oder sinken, Pfeile lenken.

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
| `src/cars.js`, `src/cars2.js`, `src/cars3.js`, `src/carbody.js` | Automodelle und Karosserie-Modellierer |
| `src/world.js`, `src/terrain.js` | Höhenmodell, Strassennetz, Gelände |
| `src/roadmesh.js`, `src/city.js`, `src/flora.js` | Strassen, Häuser und Wahrzeichen, Wälder |
| `src/vehicle.js`, `src/figure.js`, `src/actors.js`, `src/audio.js` | Fahrphysik, Figur mit Kleidern und Verkehr, Klang |
| `src/airport.js`, `src/aircraft.js`, `src/flight.js` | Flughäfen, Jets und Helikopter, Flugphysik |
| `src/bikes.js` | Motorräder, Fahrräder, Skateboards und Haltung der Fahrer |
| `src/boat.js`, `tools/piers.mjs` | Schnellboote, Stege, Kielwasser |
| `src/skiarea.js`, `src/lifts.js`, `src/skimesh.js`, `src/ski.js`, `src/skirace.js`, `src/groomer.js`, `tools/ski.mjs`, `tools/skiglatt.mjs`, `tools/skiseil.mjs` | Pisten im Gelände, Bahnen, Aussehen, Skifahren, Rennen, Pistenfahrzeuge, Planung der Skigebiete |
| `src/hockey.js`, `src/icegame.js`, `src/skater.js`, `src/rink.js`, `tools/hockey.mjs` | Eishockey: Regeln, Puck und Computerspieler; Anzeige, Steuerung und WLAN; Spielerfiguren; Halle; Probespiele ohne Anzeige |
| `src/soccer.js`, `src/soccergame.js`, `src/kicker.js`, `src/stadium.js`, `tools/soccer.mjs` | Fussball: Regeln, Ball und Computerspieler; Anbindung an `icegame.js`; Spielerfiguren; Stadion; Probespiele ohne Anzeige |
| `src/chess.js`, `src/chessgame.js`, `tools/schach.mjs` | Schach: Regeln und Computergegner; Platz, Figuren und Bedienung; Prüfung der Zugregeln |
| `src/korb.js`, `src/korbgame.js`, `tools/korb.mjs` | Freiwürfe: Flugbahn mit Ring und Brett; Platz, Anzeige und WLAN; Trefferfenster je Stufe |
| `src/felder.js`, `src/tractor.js` | Feldraster, Weiden, gepflügte und gemähte Bahnen; Traktor mit Pflug und Mähwerk |
| `src/quad.js` | Quad mit Rädern und Raupenquad: Fahrverhalten, Standplätze, Modell |
| `src/tiere.js`, `src/horse.js`, `src/data/tiere.js`, `tools/tiere.mjs` | Pferde und Kühe: Fell und Gangarten; Reiten; erzeugte Modelle und ihr Bauplan |
| `src/rail.js`, `src/railway.js`, `src/railmesh.js`, `src/trains.js`, `tools/rails.mjs` | Zugfahrt und Sicherung, Betrieb und Anzeige, Gleise und Bahnhöfe, Züge, Streckennetz |
| `src/bobgeo.js`, `src/bob.js`, `src/bobbahn.js`, `src/bobgame.js` | Bobbahn: Linie, Fahrphysik, Bahn und Bobs, Spiel |
| `src/cavegeo.js`, `src/cave.js` | Kristallhöhlen: Form der Gänge, Begehen, Felswände, Kristalle, Lampenlicht, Plan |
| `src/verzgeo.js`, `src/verzasca.js`, `src/bungy.js` | Verzasca-Staumauer: Gelände und Masse, Bauwerk, Bungy-Sprung |
| `src/chute.js`, `src/cops.js` | Fallschirm, Räuber und Polizist |
| `src/track.js`, `src/race.js`, `src/line.js` | Rennstrecke, Rennablauf und Gegner, Ideallinie |
| `src/net.js`, `src/mates.js`, `android/.../Lan.java` | Spiel im WLAN: Ablauf, Mitspieler, Verbindung (TCP 47821, Suche UDP 47822) |
| `tools/lan/` | Prüfstand mit mehreren Spielern an einem Computer |
| `tools/prep_tracks.py`, `tools/tracks/` | erzeugt `src/data/track_*.js` aus den Streckendaten |
| `tools/prep.py` | erzeugt `src/data/world.js` aus den Kartendaten |
| `src/town.js`, `tools/towns1.mjs`, `tools/towns.py`, `tools/towns2.py` | Ortschaften nach echtem Plan: Häuser, Ufermauern, Wahrzeichen; die Werkzeuge legen Strassen, Gebäude und Gewässer verkleinert in die Spielwelt und erzeugen `src/data/towns.js` (ersetzt die Strassen aus `prep.py`) |
| `tools/airports.mjs` | sucht die Plätze der Flughäfen und erzeugt `src/data/airports.js` |
| `android/` | Android-Hülle und Bauskript |

## Daten und Rechte

Höhen: [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) (Mapzen/AWS, u. a. SRTM und EU-DEM). Seen und Grenze: Natural Earth. Gipfelhöhen und -lagen: Wikipedia, [List of prominent mountains of Switzerland](https://en.wikipedia.org/wiki/List_of_prominent_mountains_of_Switzerland) und [List of highest mountains of Switzerland](https://en.wikipedia.org/wiki/List_of_highest_mountains_of_Switzerland). Rennstrecken: Verlauf von [f1-circuits](https://github.com/bacinger/f1-circuits) (MIT, © Tomislav Bacinger), Verlauf der Nordschleife aus einer GPS-Aufzeichnung; Wald, Wasser und Gebäude an den Rennstrecken sowie Strassen, Häuser und Gewässer der 19 Orte und der Lauf des Rheins © [OpenStreetMap](https://www.openstreetmap.org/copyright)-Mitwirkende, [ODbL](https://opendatacommons.org/licenses/odbl/), über Overture Maps. Die Dateien `src/data/track_*.js` , `src/data/towns.js` und `src/data/rhein.js` stehen darum unter der ODbL. 3D-Engine: three.js (MIT).
Inoffizielles Fanprojekt, nicht mit Automobili Lamborghini, Ferrari, Bugatti oder den Betreibern der Rennstrecken verbunden. Lamborghini, Ferrari, Bugatti, Pilatus und die Modellnamen sind Marken ihrer Inhaber.
