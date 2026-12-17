// 공간·메뉴·영상 목록. 좌표는 그림 안 비율(0~1). L=가로 그림, P=세로 그림
export const PRICE = 5000;
export const WELCOME = 5000;          // 첫 방문 한 잔
export const WON_PER_SEC = 50;        // 채널 영상 1초 = 50원 → 100초 = 한 잔

export const MENU = [
  { id: 'ame', name: '아이스 아메리카노', short: '아아', hot: false, desc: '고소한 원두, 얼음 가득' },
  { id: 'latte', name: '따뜻한 카페라떼', short: '라떼', hot: true, desc: '부드러운 우유 거품' },
  { id: 'vanilla', name: '바닐라 라떼', short: '바닐라', hot: false, desc: '달달한 바닐라, 아이스' },
  { id: 'choco', name: '핫초코', short: '핫초코', hot: true, desc: '진한 초콜릿에 생크림' },
];
export const menuOf = id => MENU.find(m => m.id === id);

// cup: 내 잔 바닥 가운데 위치·높이(그림 높이 대비). slots: 다른 손님 잔 자리(x, y=잔 바닥, s=잔 높이)
// glass: 빗방울·눈을 그릴 창 영역(다각형). fx: 날씨 효과. candles: 촛불 일렁임 자리
export const SPACES = {
  rain: {
    name: '비 오는 밤 창가', sub: '을지로 2층, 창밖엔 비', sound: 'rain', fx: 'rain',
    L: {
      img: 'art/rain_L.jpg', depth: 'art/rain_L_depth.jpg', aspect: 16 / 9,
      cup: [0.56, 0.9, 0.17], pager: [0.69, 0.885, 0.07],
      glass: [[0, 0], [0.47, 0], [0.47, 0.75], [0.3, 0.97], [0, 1]],
      slots: [[0.54, 0.612, 0.05], [0.6, 0.612, 0.05], [0.915, 0.618, 0.055], [0.968, 0.618, 0.055],
              [0.785, 0.556, 0.04], [0.832, 0.556, 0.04], [0.553, 0.553, 0.035], [0.598, 0.553, 0.035]],
      candles: [[0.564, 0.604], [0.939, 0.608], [0.804, 0.549], [0.573, 0.545]],
    },
    P: {
      img: 'art/rain_P.jpg', depth: 'art/rain_P_depth.jpg', aspect: 9 / 16,
      cup: [0.5, 0.9, 0.12], pager: [0.74, 0.89, 0.05],
      glass: [[0, 0], [0.42, 0], [0.42, 0.62], [0.2, 0.78], [0, 0.92]],
      slots: [[0.47, 0.606, 0.035], [0.63, 0.606, 0.035], [0.84, 0.565, 0.03], [0.53, 0.562, 0.025], [0.71, 0.522, 0.02]],
      candles: [[0.549, 0.597], [0.556, 0.56], [0.853, 0.558]],
    },
  },
  snow: {
    name: '눈 오는 한옥', sub: '북촌 한옥, 창밖엔 함박눈', sound: 'snow', fx: 'snow',
    L: {
      img: 'art/snow_L.jpg', depth: 'art/snow_L_depth.jpg', aspect: 3 / 2,
      cup: [0.55, 0.93, 0.19], pager: [0.69, 0.91, 0.075],
      glass: [[0, 0], [0.385, 0], [0.385, 0.6], [0.38, 0.73], [0, 0.75]],
      slots: [[0.46, 0.57, 0.05], [0.55, 0.57, 0.05], [0.61, 0.495, 0.03], [0.665, 0.495, 0.03],
              [0.855, 0.508, 0.032], [0.905, 0.508, 0.032], [0.885, 0.568, 0.05], [0.965, 0.568, 0.05]],
      candles: [[0.503, 0.552], [0.638, 0.485], [0.923, 0.552], [0.882, 0.5]],
    },
    P: {
      img: 'art/snow_P.jpg', depth: 'art/snow_P_depth.jpg', aspect: 2 / 3, focus: 0.42,
      cup: [0.47, 0.9, 0.13], pager: [0.64, 0.89, 0.05],
      glass: [[0, 0.03], [0.3, 0.1], [0.3, 0.62], [0.2, 0.66], [0, 0.67]],
      slots: [[0.37, 0.55, 0.035], [0.48, 0.55, 0.035], [0.55, 0.508, 0.02], [0.61, 0.508, 0.02], [0.66, 0.462, 0.018], [0.72, 0.462, 0.018]],
      candles: [[0.425, 0.54], [0.58, 0.505], [0.865, 0.512], [0.92, 0.54]],
    },
  },
  sea: {
    name: '노을 지는 바다', sub: '강릉 바닷가, 파도 소리', sound: 'sea', fx: 'sea',
    L: {
      img: 'art/sea_L.jpg', depth: 'art/sea_L_depth.jpg', aspect: 3 / 2,
      cup: [0.55, 0.92, 0.19], pager: [0.69, 0.9, 0.072],
      glass: [[0, 0.345], [0.47, 0.345], [0.47, 0.55], [0.2, 0.62], [0, 0.66]],
      slots: [[0.52, 0.475, 0.045], [0.6, 0.475, 0.045], [0.515, 0.402, 0.028], [0.565, 0.402, 0.028],
              [0.71, 0.405, 0.028], [0.76, 0.405, 0.028], [0.89, 0.458, 0.04], [0.96, 0.458, 0.04]],
      candles: [[0.562, 0.462], [0.539, 0.394], [0.735, 0.397], [0.932, 0.445]],
    },
    P: {
      img: 'art/sea_P.jpg', depth: 'art/sea_P_depth.jpg', aspect: 2 / 3, focus: 0.4,
      cup: [0.45, 0.9, 0.13], pager: [0.62, 0.89, 0.05],
      glass: [[0, 0.36], [0.36, 0.36], [0.36, 0.5], [0.15, 0.56], [0, 0.6]],
      slots: [[0.45, 0.463, 0.035], [0.58, 0.463, 0.035], [0.44, 0.412, 0.022], [0.51, 0.412, 0.022], [0.66, 0.408, 0.022], [0.72, 0.408, 0.022]],
      candles: [[0.51, 0.455], [0.475, 0.41], [0.69, 0.405], [0.915, 0.44]],
    },
  },
};
export const SPACE_IDS = Object.keys(SPACES);

// 콜키·콜라키 채널 영상(조회수 나온 것 위주). 보는 만큼 카페 머니 적립
export const CHANNEL = 'https://www.youtube.com/@colraki';
export const VIDEOS = [
  { id: 'e-HzZ4NNzNw', title: '만약 1년 동안 매일 달린다면?' },
  { id: 'P4e_2a2evvw', title: '옛날 놀이터 국룰 특징ㄷㄷ' },
  { id: 'txk4sAhX2Tk', title: '옛날 오락실 국룰 특징ㄷㄷ' },
  { id: 'v6BMYIZkWEg', title: '옛날 학교 컴퓨터실 국룰ㅋㅋ' },
  { id: 'cNtblVYyE7o', title: '통장에 갑자기 10억이 들어온다면? (현실 버전)' },
  { id: 'yzCGMJ5FXGk', title: '직장인 쉬는 날 휴식 유형ㅋㅋ 너는 무슨 유형?' },
  { id: 'Yhs69Ngunu0', title: '멈춘 세상에서 나 말고 움직이는 사람이 있었다 | LIFE' },
  { id: 'YL-b3KF96Dg', title: "눈 사이 '논' 하나, 3단계까지 찾으면 상위 1%" },
  { id: '5mbQKAZky3c', title: '멈춘 그림인데 돌아 보여요? 1초만 보세요' },
  { id: '4Al4KvCkXiY', title: '마주 본 두 얼굴? 하얀 항아리? 먼저 보인 게 이번 주 운세' },
  { id: 'bHZh7dOnuco', title: 'LIFE 1화 | 퇴근길에 40미터 구덩이로 떨어졌다' },
];

export const won = n => n.toLocaleString('ko-KR') + '원';

// 화면은 정적 사이트(keota), 손님 연결은 Node 서버(keotaws). 로컬에서는 같은 곳
export const API = /\.onrender\.com$/.test(location.hostname) && !location.hostname.startsWith('keotaws') ? 'https://keotaws.onrender.com' : '';
