import './index'; // 서버를 켠다 (.env도 여기서 가장 먼저 읽는다)
import { setAdminAuth } from './auth/adminAuth';
import { DEMO_EMAIL, demoAuth } from './auth/demoAuth';
import { usesSupabase } from './store/reports';

// npm run dev로 켤 때만 쓰는 시작 파일. 배포(npm start)는 index.ts로 바로 시작하고, 이 파일은 묶음에 들어가지 않는다.
if (usesSupabase) {
  console.log('담당자 로그인: Supabase 계정');
} else {
  setAdminAuth(demoAuth);
  console.log(`담당자 로그인: 시연 계정 ${DEMO_EMAIL} (개발용. 배포에서는 켜지지 않는다)`);
}
