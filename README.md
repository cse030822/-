# 비눗방울 놀이 ✨ — Soap Bubble Media Art

Three.js + MediaPipe로 만든 인터랙티브 미디어 아트. 웹캠 앞에서 손으로 비눗방울
틀을 만들고 입으로 "후~" 불면, 꿀렁거리는 무지개빛 비눗방울이 날아갑니다.

> **`bubble.html` 파일 하나면 끝입니다.** 빌드 도구가 필요 없어요. three와 MediaPipe는
> CDN(import map)에서 자동으로 불러옵니다. (인터넷 연결 필요)

## 실행 방법

### 방법 1 — 그냥 열기 (가장 간단)
`bubble.html`을 더블클릭해서 Chrome / Edge로 엽니다. 카메라 권한을 묻는 창이 뜨면
**허용**하세요.

> ⚠️ 일부 Chrome 버전은 `file://`로 연 페이지의 카메라를 막습니다. 카메라가 안 켜지면
> 아래 **방법 2**로 로컬 서버에서 여세요.

### 방법 2 — 로컬 서버로 열기 (카메라가 가장 안정적)
폴더에서 아래 중 하나를 실행하고, 안내된 주소(예: `http://localhost:8080`)를 엽니다.

```bash
npx serve            # Node가 있으면 (별도 설치 불필요)
# 또는 이미 들어있는 Vite로:  npx vite
```

`localhost`는 보안 컨텍스트라 카메라 사용이 항상 허용됩니다.

## 조작법

- **거울**: 화면에 내 모습이 거울처럼 보입니다.
- **양손 핀치 → 틀 생성**: 두 손의 손가락 끝을 엄지에 모으면(핀치) 두 손 사이에
  비눗방울 틀이 생깁니다.
- **손가락 개수 → 모양** (엄지 포함): 2개 동그라미 · 3개 삼각형 · 4개 사각형 · 5개 별.
- **입으로 "후~" 불기**: 입을 동그랗게 오므리면 틀에서 비눗방울이 만들어져 앞으로
  날아갑니다.
- **H 키**: 디버그 HUD 토글 (fps / 손 인식 / 현재 모양 / blowScore). 임계값 튜닝용.

## 튜닝 포인트 (`bubble.html` 안의 값)

- **핀치 민감도**: `Gestures._analyzeHand`의 정규화 거리 임계값 `0.55`.
- **blow 임계값**: `_updateBlow`의 히스테리시스(켜짐 `0.5` / 꺼짐 `0.32`).
- **꿀렁 강도 / 무지개**: `createBubbleMaterial`의 uniforms (`uNoiseAmp`, `uNoiseFreq`, `uFilmScale`).
- "후 부는 것"은 실제 호흡이 아니라 **입모양(pucker/funnel)** 으로만 감지됩니다.

## 참고

- 권장 브라우저: **Chrome / Edge** (WebGL2 + MediaPipe GPU delegate).
- 처음 실행 시 MediaPipe wasm + 모델 파일을 CDN에서 내려받습니다(잠깐 걸릴 수 있음).
- `index.html` + `src/` + `package.json`은 동일한 앱의 **Vite(모듈 분리) 버전**입니다.
  단일 파일만 쓸 거라면 삭제해도 됩니다. (`npm install && npm run dev`로 실행)
