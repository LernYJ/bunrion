import { existsSync } from 'node:fs';

// server/.env 파일이 있으면 읽어서 process.env에 넣는다 (Node에 들어 있는 기능이라 라이브러리가 필요 없다).
// Azure에는 .env가 없고 '환경 변수' 화면에 등록한 값이 process.env에 바로 들어온다.
// 이 파일은 index.ts에서만, 가장 먼저 불러온다 → 테스트는 app.ts만 쓰므로 .env가 있어도 DB에 연결되지 않는다.
if (existsSync('.env')) process.loadEnvFile('.env');
