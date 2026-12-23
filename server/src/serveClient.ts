import { existsSync } from 'node:fs';
import path from 'node:path';
import express, { type Express } from 'express';

/**
 * 빌드된 화면(client/dist)을 서버가 함께 보여 주게 한다. 배포할 때만 쓰인다.
 * 폴더에 index.html이 없으면 아무 일도 하지 않는다 → 개발할 때와 테스트할 때는 지금까지와 똑같다.
 */
export function serveClient(app: Express, clientDir: string): boolean {
  if (!existsSync(path.join(clientDir, 'index.html'))) return false;

  // 1) 실제로 있는 파일(js, css 등)은 그대로 보낸다
  app.use(express.static(clientDir));

  // 2) /report, /admin/reports/3 같은 화면 주소는 파일이 없으므로 index.html을 보낸다
  //    → 어떤 화면을 보여 줄지는 React Router가 정한다. 이게 없으면 새로고침할 때 404가 난다.
  app.use((req, res, next) => {
    const isPage = req.method === 'GET' || req.method === 'HEAD';
    const isApi = req.path === '/api' || req.path.startsWith('/api/');
    const isFile = path.extname(req.path) !== ''; // 없는 .js 파일에 HTML을 보내지 않도록 제외
    if (!isPage || isApi || isFile) return next();
    res.sendFile('index.html', { root: clientDir });
  });

  return true;
}
