let mergedData = [];
let isLoading = true;
let errorMessage = "";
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
  // 透過 CORS 代理伺服器來繞過瀏覽器的跨域限制 (更換為 corsproxy.io 以避免 408 逾時錯誤)
  const apiUrl = `https://corsproxy.io/?${encodeURIComponent(targetUrl)}`;
  
  // 採用 GET 方法取得資料
  fetch(apiUrl, {
    method: "GET"
  })
  .then(response => {
    // 檢查 HTTP 狀態碼是否正常
    if (!response.ok) {
      throw new Error(`網路錯誤，狀態碼: ${response.status}`);
    }
    return response.json();
  })
  .then(data => {
    let rawData = [];
    // 判斷回傳的 JSON 結構並提取資料
    if (Array.isArray(data)) {
      rawData = data;
    } else if (data.data && Array.isArray(data.data)) {
      rawData = data.data;
    } else if (data.list && Array.isArray(data.list)) {
      rawData = data.list;
    } else {
      rawData = [data]; 
    }

    // 將雨量資料與座標資料進行合併 (加強容錯，對應大小寫差異與使用站名比對)
    mergedData = rawData.map(item => {
      const stNo = item.stationNo || item.StationNo || item.id;
      const stName = item.stationName || item.StationName || item.name || "未知測站";
      
      let coords = stationCoords[stNo];
      
      // 如果用站號找不到，嘗試用站名比對
      if (!coords) {
        const foundKey = Object.keys(stationCoords).find(key => 
          stName.includes(stationCoords[key].name) || stationCoords[key].name.includes(stName)
        );
        if (foundKey) {
          coords = stationCoords[foundKey];
        }
      }

      if (coords) {
        // 回傳一個包含原始資料與經緯度的新物件，並統一確保站名存在
        return { ...item, ...coords, stationName: stName };
      }
      return item; 
    }).filter(item => item.lon && item.lat); // 過濾掉沒有座標的測站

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
    stroke(255, 200);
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

// 當瀏覽器視窗大小改變時，自動重新調整畫布大小，維持全螢幕狀態
function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
}
