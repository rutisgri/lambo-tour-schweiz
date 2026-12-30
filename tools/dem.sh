# lädt Höhenkacheln und Natural-Earth-Daten nach dl/
cd "$(dirname "$0")/.." && mkdir -p dl/dem
for f in ne_10m_lakes:lakes ne_10m_lakes_europe:lakes_eu ne_10m_admin_0_countries:countries; do curl -s -o dl/${f#*:}.geojson https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/${f%:*}.geojson; done
cd dl/dem
for x in $(seq 264 271); do for y in $(seq 178 184); do echo "$x $y"; done; done | xargs -P 8 -L1 sh -c 'curl -s -m 60 --retry 3 -o $0_$1.png https://elevation-tiles-prod.s3.amazonaws.com/terrarium/9/$0/$1.png'
