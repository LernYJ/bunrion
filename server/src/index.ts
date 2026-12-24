import './env'; // 반드시 첫 줄: 아래 파일들이 읽히기 전에 .env 값을 넣어야 한다
import app from './app';
import { seedReports } from './store/memoryReports';
import { usesSupabase } from './store/reports';

// 샘플 제보는 메모리 저장일 때만 넣는다. DB에는 server/supabase/02_samples.sql로 한 번만 직접 넣는다
if (!usesSupabase) seedReports();

const port = process.env.PORT || 3001;

app.listen(port, () => {
  console.log(`bunrion-server listening on port ${port}`);
  console.log(
    usesSupabase
      ? '제보 저장: Supabase (서버를 껐다 켜도 남는다)'
      : '제보 저장: 메모리 (서버를 끄면 사라진다. SUPABASE_URL과 SUPABASE_SECRET_KEY를 넣으면 Supabase를 쓴다)',
  );
});
