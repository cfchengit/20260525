let mergedData = [];
let isLoading = true;
let errorMessage = "";
let updateTime = ""; // 記錄取得資料的時間
let myMap;
let canvas;
const mappa = new Mappa('Leaflet');

// Mappa 地圖初始設定 (設定為台北市中心與適合的縮放比例)
const options = {
  lat: 25.08,
  lng: 121.55,
  zoom: 12,
  style: "https://{s}.tile.osm.org/{z}/{x}/{y}.png"
};

// 台北市雨量觀測站座標資料
// 資料來源: 中央氣象署開放資料平台
const stationCoords = {
    "C0AC70": { "name": "信義", "lon": 121.5646, "lat": 25.037823 },
    "C0A9F0": { "name": "內湖", "lon": 121.57545, "lat": 25.079422 },
    "C0AH70": { "name": "松山", "lon": 121.55042, "lat": 25.04871 },
    "C0A9E0": { "name": "士林", "lon": 121.50302, "lat": 25.090254 },
    "C0A9C0": { "name": "大安", "lon": 121.51665, "lat": 25.042333 },
    "C0A9A0": { "name": "大同", "lon": 121.5106, "lat": 25.0632 },
    "C0AD40": { "name": "石牌", "lon": 121.515, "lat": 25.113 },
    "C0AC40": { "name": "大屯山", "lon": 121.529, "lat": 25.173 },
    "C0AC60": { "name": "文山", "lon": 121.559, "lat": 24.999 },
    "C0AC80": { "name": "松山", "lon": 121.559, "lat": 25.052 },
    "C0ACA0": { "name": "大直", "lon": 121.549, "lat": 25.077 },
    "C0AD30": { "name": "貓空", "lon": 121.586, "lat": 24.978 },
    "C0AI00": { "name": "竹子湖", "lon": 121.543, "lat": 25.162 },
    "C0A9B0": { "name": "中山", "lon": 121.538, "lat": 25.057 },
    "C0A9G0": { "name": "南港", "lon": 121.599, "lat": 25.053 },
    "C0A990": { "name": "萬華", "lon": 121.508, "lat": 25.03, },
    "C0AD00": { "name": "天母", "lon": 121.517, "lat": 25.133, },
    "C0AD10": { "name": "菁山", "lon": 121.573, "lat": 25.117, },
    "C0AD20": { "name": "擎天崗", "lon": 121.589, "lat": 25.117, },
    "C0AD50": { "name": "鞍部", "lon": 121.533, "lat": 25.183, },
    "C0AD60": { "name": "坪頂", "lon": 121.56, "lat": 25.193, },
    "C0AD70": { "name": "風櫃嘴", "lon": 121.602, "lat": 25.15, },
    "C0AD80": { "name": "福德", "lon": 121.59, "lat": 25.01, },
    "C0AD90": { "name": "指南", "lon": 121.56, "lat": 24.98, },
};

function setup() {
  // 建立全螢幕畫布
  canvas = createCanvas(windowWidth, windowHeight);
  canvas.style('z-index', '9999'); // 將畫布強制移到最上層
  canvas.style('pointer-events', 'none'); // 讓滑鼠能穿透畫布去拖曳底層地圖
  
  // 初始化 Mappa.js 的地圖並覆蓋在 p5 畫布的底層
  myMap = mappa.tileMap(options);
  myMap.overlay(canvas);

  // 定義台北市即時雨量開放資料 API 位址
  const targetUrl = "https://wic.gov.taipei/OpenData/API/Rain/Get?stationNo=&loginId=open_rain&dataKey=85452C1D";
  const proxyRainUrl = `https://corsproxy.io/?${encodeURIComponent(targetUrl)}`;

  // 加入台北市水利處的「雨量站基本資料」API (這支 API 才有提供各站的經緯度)
  const stationInfoUrl = "https://data.taipei/api/v1/dataset/b2289657-3aa5-4dd6-9e6d-5a9e3ddf7af1?scope=resourceAquire";
  const proxyStationUrl = `https://corsproxy.io/?${encodeURIComponent(stationInfoUrl)}`;
  
  // 同時抓取「即時雨量」與「測站經緯度座標」兩包資料
  Promise.all([
    fetch(proxyRainUrl).then(res => {
      if (!res.ok) throw new Error(`雨量 API 錯誤，狀態碼: ${res.status}`);
      return res.json();
    }),
    fetch(proxyStationUrl).then(res => {
      if (!res.ok) throw new Error(`座標 API 錯誤，狀態碼: ${res.status}`);
      return res.json();
    })
  ])
  .then(([rainData, stationRes]) => {
    let rawData = [];
    // 1. 整理雨量資料
    if (Array.isArray(rainData)) {
      rawData = rainData;
    } else if (rainData.data && Array.isArray(rainData.data)) {
      rawData = rainData.data;
    } else if (rainData.list && Array.isArray(rainData.list)) {
      rawData = rainData.list;
    } else {
      rawData = [rainData]; 
    }

    // 取得資料時間 (台北市雨量 API 通常為 recTime 或 time)
    if (rawData.length > 0) {
      updateTime = rawData[0].recTime || rawData[0].time || rawData[0].Datetime || "未知時間";
      updateTime = updateTime.replace("T", " "); // 將 T 替換成空白讓時間更易讀
    }

    // 2. 建立動態座標字典 (將抓下來的測站清單轉為以 STATIONID 為 key 的物件)
    let dynamicCoords = {};
    if (stationRes && stationRes.result && stationRes.result.results) {
      stationRes.result.results.forEach(st => {
        dynamicCoords[st.STATIONID] = {
          name: st.NAME,
          lon: parseFloat(st["經度"]),
          lat: parseFloat(st["緯度"])
        };
      });
    }

    // 3. 將雨量資料與動態抓取的座標資料進行比對與合併
    mergedData = rawData.map(item => {
      const stNo = item.stationNo || item.StationNo || item.id;
      const stName = item.stationName || item.StationName || item.name || "未知測站";
      
      // 先從動態抓取的字典找，找不到再從程式碼上方預設的 stationCoords 找
      let coords = dynamicCoords[stNo] || stationCoords[stNo];
      
      // 若代碼不吻合，嘗試用站名比對動態字典
      if (!coords) {
        const foundKey = Object.keys(dynamicCoords).find(key => 
          stName.includes(dynamicCoords[key].name) || dynamicCoords[key].name.includes(stName)
        );
        if (foundKey) {
          coords = dynamicCoords[foundKey];
        }
      }

      // 如果還是找不到，最後再嘗試比對預設字典
      if (!coords) {
        const foundKey = Object.keys(stationCoords).find(key => 
          stName.includes(stationCoords[key].name) || stationCoords[key].name.includes(stName)
        );
        if (foundKey) {
          coords = stationCoords[foundKey];
        }
      }

      // 合併經緯度
      if (coords && coords.lat && coords.lon) {
        return { ...item, ...coords, stationName: stName };
      }
      
      return item; 
    }).filter(item => item.lon && item.lat); // 嚴格過濾沒有座標的測站

    isLoading = false;
  })
  .catch(error => {
    console.error("取得資料失敗:", error);
    errorMessage = error.toString();
    isLoading = false;
  });
}

function draw() {
  // 使用 clear() 取代 background() 以保持畫布背景透明，這樣才看得到底層的 Mappa 地圖
  clear();
  

  // 若資料正在載入中，顯示載入文字
  if (isLoading) {
    fill(0);
    stroke(255);
    strokeWeight(3);
    textAlign(CENTER, CENTER);
    textSize(32);
    text("資料載入中... 請稍候", width / 2, height / 2);
    return;
  }
  
  // 若發生錯誤，顯示錯誤訊息
  if (errorMessage !== "") {
    fill(255, 100, 100);
    textAlign(CENTER, CENTER);
    textSize(32);
    text("發生錯誤:\n" + errorMessage, width / 2, height / 2);
    return;
  }
  
  // 繪製標題
  textAlign(LEFT, TOP);
  textSize(28);
  fill(0);
  stroke(255);
  strokeWeight(4);
  text("台北市即時雨量地圖", 20, 20);
  
  // 顯示資料取得時間
  textSize(16);
  strokeWeight(2);
  text(`資料時間: ${updateTime}`, 20, 55);

  // 記錄目前滑鼠懸停的測站
  let hoveredStation = null;

  // 繪製測站資料
  for (let i = 0; i < mergedData.length; i++) {
    const station = mergedData[i];

    // 使用 Mappa 的 latLngToPixel() 函數將經緯度轉換為畫布上的 XY 座標
    const pos = myMap.latLngToPixel(station.lat, station.lon);
    if (pos.x === undefined || pos.y === undefined) continue;
    const x = pos.x;
    const y = pos.y;

    // 繪製測站的圓點 (支援不同大小寫的屬性，加上 || 0 防呆)
    const rawRain = (station.rain !== undefined) ? station.rain : station.Rain;
    const rainAmount = parseFloat(rawRain) || 0;
    
    // 根據雨量大小設定圓圈顏色 (氣象局常見雨量分級)
    let rainColor;
    if (rainAmount === 0) {
      rainColor = color(200, 200, 200, 150); // 無雨 (半透明灰色)
    } else if (rainAmount < 10) {
      rainColor = color(50, 200, 50, 220);   // 小雨 (綠色)
    } else if (rainAmount < 30) {
      rainColor = color(255, 200, 0, 220);   // 中雨 (黃色)
    } else if (rainAmount < 50) {
      rainColor = color(255, 120, 0, 220);   // 大雨 (橘色)
    } else if (rainAmount < 100) {
      rainColor = color(255, 50, 50, 220);   // 豪雨 (紅色)
    } else {
      rainColor = color(150, 0, 150, 220);   // 大豪雨 (紫色)
    }
    fill(rainColor);
    stroke(255, 0, 0); // 圓的框線改為紅色
    strokeWeight(2);
    
    // 圓點大小也隨著雨量變化 (將原本的 10~25 放大為 20~60)
    const circleSize = map(rainAmount, 0, 50, 20, 60, true);
    ellipse(x, y, circleSize, circleSize);

    // 檢查滑鼠是否停留在這顆圓點上
    const d = dist(mouseX, mouseY, x, y);
    if (d < circleSize / 2 + 5) {
      hoveredStation = { ...station, x, y, rainAmount };
    }
  }

  // 繪製右下角的雨量圖例
  drawLegend();

  // 將懸停資訊留到最後才畫，確保它會在最上層不會被其他點蓋住
  if (hoveredStation) {
    // 顯示該站詳細資訊 (包含站名與雨量)
    const infoText = `站名: ${hoveredStation.stationName}\n雨量: ${hoveredStation.rainAmount} mm`;
    const textW = 120;
    const textH = 45;
    
    fill(0, 0, 0, 200);
    noStroke();
    rect(hoveredStation.x + 15, hoveredStation.y - textH / 2, textW, textH, 8);
    
    fill(255);
    textAlign(LEFT, CENTER);
    textSize(14);
    text(infoText, hoveredStation.x + 25, hoveredStation.y);

    // 若雨量為 0，在右上角顯示大太陽動畫
    if (hoveredStation.rainAmount === 0) {
      drawSunAnimation();
    }
  }
}

// 繪製右上角的大太陽動畫
function drawSunAnimation() {
  push();
  // 座標移到右上角
  translate(width - 100, 100);
  
  // 根據 frameCount 讓太陽轉動
  rotate(frameCount * 0.02);
  
  // 畫太陽主體
  fill(255, 204, 0);
  stroke(255, 153, 0);
  strokeWeight(4);
  ellipse(0, 0, 60, 60);
  
  // 畫太陽的 8 道光芒
  for (let i = 0; i < 8; i++) {
    line(0, -40, 0, -65);
    rotate(PI / 4); // 每次旋轉 45 度 (PI / 4)
  }
  pop();

  // 在太陽下方加上文字提示
  push();
  fill(255, 204, 0);
  stroke(0);
  strokeWeight(3);
  textSize(22);
  textAlign(CENTER, TOP);
  text("晴天大太陽！", width - 100, 180);
  pop();
}

// 繪製右下角雨量圖例
function drawLegend() {
  push();
  // 將原點移動到畫面右下角 (預留寬高空間)
  translate(width - 140, height - 190);
  
  // 繪製半透明背景白框
  fill(255, 255, 255, 220);
  stroke(200);
  strokeWeight(1);
  rect(0, 0, 120, 170, 8);
  
  // 繪製標題
  fill(0);
  noStroke();
  textSize(14);
  textAlign(CENTER, TOP);
  text("雨量圖例 (mm)", 60, 10);
  
  // 定義級距與顏色對應 (與 draw 函數內的設定保持一致)
  const legendData = [
    { label: "無雨 (0)", c: color(200, 200, 200, 150) },
    { label: "小雨 (<10)", c: color(50, 200, 50, 220) },
    { label: "中雨 (10-30)", c: color(255, 200, 0, 220) },
    { label: "大雨 (30-50)", c: color(255, 120, 0, 220) },
    { label: "豪雨 (50-100)", c: color(255, 50, 50, 220) },
    { label: "大豪雨 (>100)", c: color(150, 0, 150, 220) }
  ];
  
  textAlign(LEFT, CENTER);
  textSize(12);
  for (let i = 0; i < legendData.length; i++) {
    let yPos = 40 + i * 22;
    fill(legendData[i].c);
    stroke(255, 0, 0); // 圖例的圓圈框線也改為紅色
    strokeWeight(1);
    ellipse(20, yPos, 14, 14);
    
    fill(0);
    noStroke();
    text(legendData[i].label, 35, yPos);
  }
  pop();
}

// 當瀏覽器視窗大小改變時，自動重新調整畫布大小，維持全螢幕狀態
function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
}

// TWD97 轉 WGS84 經緯度公式
function twd97_to_latlng(x, y) {
  const a = 6378137.0;
  const b = 6356752.314245;
  const lon0 = 121 * Math.PI / 180;
  const k0 = 0.9999;
  const dx = 250000;
  
  const e = Math.sqrt(1 - Math.pow(b, 2) / Math.pow(a, 2));
  x -= dx;
  
  const M = y / k0;
  const mu = M / (a * (1.0 - Math.pow(e, 2) / 4.0 - 3.0 * Math.pow(e, 4) / 64.0 - 5.0 * Math.pow(e, 6) / 256.0));
  const e1 = (1.0 - Math.sqrt(1.0 - Math.pow(e, 2))) / (1.0 + Math.sqrt(1.0 - Math.pow(e, 2)));
  
  const J1 = 3.0 * e1 / 2.0 - 27.0 * Math.pow(e1, 3) / 32.0;
  const J2 = 21.0 * Math.pow(e1, 2) / 16.0 - 55.0 * Math.pow(e1, 4) / 32.0;
  const J3 = 151.0 * Math.pow(e1, 3) / 96.0;
  const J4 = 1097.0 * Math.pow(e1, 4) / 512.0;
  
  const fp = mu + J1 * Math.sin(2.0 * mu) + J2 * Math.sin(4.0 * mu) + J3 * Math.sin(6.0 * mu) + J4 * Math.sin(8.0 * mu);
  
  const e2 = Math.pow(e * a / b, 2);
  const C1 = Math.pow(e2 * Math.cos(fp), 2);
  const T1 = Math.pow(Math.tan(fp), 2);
  const R1 = a * (1.0 - Math.pow(e, 2)) / Math.pow(1.0 - Math.pow(e * Math.sin(fp), 2), 1.5);
  const N1 = a / Math.sqrt(1.0 - Math.pow(e * Math.sin(fp), 2));
  const D = x / (N1 * k0);
  
  const Q1 = N1 * Math.tan(fp) / R1;
  const Q2 = Math.pow(D, 2) / 2.0;
  const Q3 = (5.0 + 3.0 * T1 + 10.0 * C1 - 4.0 * Math.pow(C1, 2) - 9.0 * e2) * Math.pow(D, 4) / 24.0;
  const Q4 = (61.0 + 90.0 * T1 + 298.0 * C1 + 45.0 * Math.pow(T1, 2) - 3.0 * Math.pow(C1, 2) - 252.0 * e2) * Math.pow(D, 6) / 720.0;
  
  let lat = fp - Q1 * (Q2 - Q3 + Q4);
  
  const Q5 = D;
  const Q6 = (1.0 + 2.0 * T1 + C1) * Math.pow(D, 3) / 6.0;
  const Q7 = (5.0 - 2.0 * C1 + 28.0 * T1 - 3.0 * Math.pow(C1, 2) + 8.0 * e2 + 24.0 * Math.pow(T1, 2)) * Math.pow(D, 5) / 120.0;
  
  let lon = lon0 + (Q5 - Q6 + Q7) / Math.cos(fp);
  
  lat = lat * 180 / Math.PI;
  lon = lon * 180 / Math.PI;
  
  return { lat: lat, lon: lon };
}
