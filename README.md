# Ticker

Windows 상단 36px CRT 스타일 시세 티커바 (Electron + React + TypeScript + Vite)

## 실행

```bash
npm install
npm run electron:dev
```

## 빌드

```bash
npm run electron:build
```

## 설정

앱 최초 실행 시 `%APPDATA%/ticker/settings.json` 이 생성됩니다.
`settings.default.json` 을 참고하여 종목 및 갱신 주기를 수정하세요.

```json
{
  "symbols": [
    { "symbol": "BTC", "provider": "dummy", "type": "crypto" }
  ],
  "refreshIntervalMs": 600000
}
```

## API 프로바이더

| provider   | 용도              | 상태     |
|------------|-------------------|----------|
| dummy      | 비상장/플레이스홀더 | 활성   |
| binance    | 암호화폐 (USDT)   | 활성     |
| bithumb    | 국내 거래소 (KRW) | 활성     |
| coingecko  | 암호화폐          | 스켈레톤 |
| yahoo      | 지수/환율         | 활성     |

`settings.json` 에서 `provider` 값을 변경하면 해당 API로 전환됩니다.

## 우클릭 메뉴

- 새로고침
- 설정 열기
- 종료
