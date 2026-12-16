#!/bin/bash
# NASA 3D Resources（パブリックドメイン）のテクスチャを assets/nasa に取得する
set -e
cd "$(dirname "$0")/../assets"
[ -d nasa ] || git clone -q --filter=blob:none --no-checkout --depth 1 https://github.com/nasa/NASA-3D-Resources.git nasa
cd nasa
git sparse-checkout init --no-cone
git sparse-checkout set "/Images and Textures/Venus/Venus.jpg" "/Images and Textures/Mars/Mars.jpg" "/Images and Textures/Jupiter/Jupiter.jpg" "/Images and Textures/Saturn/Saturn.jpg" "/Images and Textures/Neptune/Neptune.jpg" "/Images and Textures/Earth (B)/Earth (B).jpg" "/Images and Textures/Hipparcos Star Map/Hipparcos Star Map.jpg" "/Images and Textures/Moon/Moon.jpg"
git checkout -q HEAD

# Natural Earth（パブリックドメイン）の陸地データを assets/naturalearth に取得する
mkdir -p "$(dirname "$0")/../naturalearth" && cd "$(dirname "$0")/../naturalearth"
for f in ne_110m_land ne_10m_land; do
  [ -f $f.geojson ] || curl -sL -o $f.geojson "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/$f.geojson"
done
