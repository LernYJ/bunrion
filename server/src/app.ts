import cors from 'cors';
import express from 'express';
import {
  REPORT_STATUSES,
  REPORT_TYPES,
  type ReportStatus,
  type ReportType,
} from '../../shared/types';

export const SHARED_REPORT_SCHEMA_META: {
  reportTypes: readonly ReportType[];
  reportStatuses: readonly ReportStatus[];
} = {
  reportTypes: REPORT_TYPES,
  reportStatuses: REPORT_STATUSES,
};

export const app = express();

app.use(cors());
app.use(express.json());

app.get('/api/health', (_req, res) => {
  res.status(200).json({
    ok: true,
    service: 'bunrion-server',
  });
});

export default app;
