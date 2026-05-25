let apiData = [];
let isLoading = true;
let errorMessage = "";

function setup() {
  // 建立全螢幕畫布
  createCanvas(windowWidth, windowHeight);
  
  // 定義台北市即時雨量開放資料 API 位址
  const targetUrl = "https://wic.gov.taipei/OpenData/API/Rain/Get?stationNo=&loginId=open_rain&dataKey=85452C1D";
  // 透過 CORS 代理伺服器 (allorigins) 來繞過瀏覽器的跨域限制
  const apiUrl = `https://api.allorigins.win/raw?url=${encodeURIComponent(targetUrl)}`;
  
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
    // 判斷回傳的 JSON 結構並提取資料
    // 一般 OpenData 會回傳陣列，或者是包裝在某個物件屬性內 (例如 data 或 list)
    if (Array.isArray(data)) {
      apiData = data;
    } else if (data.data && Array.isArray(data.data)) {
      apiData = data.data;
    } else if (data.list && Array.isArray(data.list)) {
      apiData = data.list;
    } else {
      // 如果回傳的是單一物件，就把它放入陣列中以利後續的迴圈處理
      apiData = [data]; 
    }
    isLoading = false;
  })
  .catch(error => {
    console.error("取得資料失敗:", error);
    errorMessage = error.toString();
    isLoading = false;
  });
}

function draw() {
  // 設定背景顏色 (深灰色)
  background(30);
  
  // 若資料正在載入中，顯示載入文字
  if (isLoading) {
    fill(255);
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
  fill(0, 255, 200);
  text("台北市即時雨量資料", 20, 20);
  
  // 繪製資料內容
  textSize(16);
  fill(255);
  
  // 設定排版初始座標與行距
  let x = 20;
  let y = 80;
  let colWidth = 380;
  let rowHeight = 30;
  
  if (apiData.length === 0) {
    text("目前無資料或資料格式無法解析", 20, 80);
    return;
  }
  
  // 將每一筆測站資料列出來
  for (let i = 0; i < apiData.length; i++) {
    let item = apiData[i];
    
    // 應對各種常見的 OpenData JSON 鍵值命名習慣
    let stationName = item.stationName || item.StationName || item.name || "未知測站";
    let rainInfo = (item.rain !== undefined) ? item.rain : ((item.Rain !== undefined) ? item.Rain : "N/A");
    let recTime = item.recTime || item.RecTime || item.time || "";
    
    let displayText = "";
    
    // 如果抓不到預期的欄位，自動改為顯示原始 JSON 字串，方便開發者進行除錯或查看結構
    if (stationName === "未知測站" && rainInfo === "N/A") {
      displayText = JSON.stringify(item).substring(0, 45) + "..."; 
    } else {
      displayText = `📍 ${stationName} | 雨量: ${rainInfo} mm | 時間: ${recTime}`;
    }
    
    // 將資料顯示在畫布上
    text(displayText, x, y);
    y += rowHeight;
    
    // 當文字即將超過畫面底部時，自動換到下一個直行繼續顯示
    if (y > height - 40) {
      y = 80;
      x += colWidth;
    }
  }
}

// 當瀏覽器視窗大小改變時，自動重新調整畫布大小，維持全螢幕狀態
function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
}
