import path from 'node:path';
import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import {
  REPORT_STATUSES,
  REPORT_TYPES,
  type ReportStatus,
  type ReportType,
} from '../../shared/types';
import { AuthUnavailableError } from './auth/types';
import { adminRouter } from './routes/admin';
import { itemsRouter } from './routes/items';
import { photosRouter } from './routes/photos';
import { reportsRouter } from './routes/reports';
import { serveClient } from './serveClient';
import { StorageError } from './store/types';

export const SHARED_REPORT_SCHEMA_META: {
  reportTypes: readonly ReportType[];
  reportStatuses: readonly ReportStatus[];
} = {
  reportTypes: REPORT_TYPES,
  reportStatuses: REPORT_STATUSES,
};

export const app = express();

app.use(cors());
app.use('/api/photos', photosRouter);
app.use(express.json());

app.get('/api/health', (_req, res) => {
  res.status(200).json({
    ok: true,
    service: 'bunrion-server',
  });
});

app.use('/api/items', itemsRouter);
app.use('/api/reports', reportsRouter);
app.use('/api/admin', adminRouter);

// 배포할 때 server 옆 public 폴더에 넣어 둔 화면 파일을 함께 보여 준다 (반드시 API 라우터 뒤)
serveClient(app, path.resolve(process.cwd(), 'public'));

// 에러 처리 미들웨어 (반드시 모든 라우터 뒤, 인자 4개)
// 깨진 JSON 요청은 express.json()이 에러를 내는데, 그대로 두면 HTML 에러 페이지가 나간다
// → 약속대로 { error } JSON으로 바꿔서 응답한다
app.use((err: unknown, req: Request, res: Response, _next: NextFunction) => {
  const errType = typeof err === 'object' && err !== null && 'type' in err ? err.type : undefined;
  const errStatus = typeof err === 'object' && err !== null && 'status' in err ? err.status : undefined;
  if (errType === 'entity.too.large' || errStatus === 413) {
    const isPhotoUpload = req.originalUrl.startsWith('/api/photos');
    res.status(413).json({
      error: isPhotoUpload ? '사진은 3MB 이하만 올릴 수 있습니다.' : '요청 크기가 너무 큽니다.',
    });
    return;
  }
  if (errType === 'entity.parse.failed') {
    res.status(400).json({ error: '요청 JSON 형식이 올바르지 않습니다.' });
    return;
  }
  console.error(err); // 자세한 이유는 서버 기록에만 남긴다
  if (err instanceof StorageError) {
    res.status(503).json({ error: '제보 저장소에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.' });
    return;
  }
  if (err instanceof AuthUnavailableError) {
    res.status(503).json({ error: '담당자 확인 서비스에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.' });
    return;
  }
  res.status(500).json({ error: '서버 오류가 발생했습니다.' });
});

export default app;
