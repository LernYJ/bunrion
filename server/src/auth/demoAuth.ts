import type { AdminAuth } from './types';

// 개발용 시연 계정. 키가 없는 컴퓨터에서 npm run dev로 켰을 때만 쓴다.
// tsconfig.build.json에서 빼 두었기 때문에 배포되는 묶음에는 이 파일이 아예 들어가지 않는다.
// 이 비밀번호는 GitHub에 공개되어 있다. 진짜 담당자 계정에 절대 쓰지 않는다.
export const DEMO_EMAIL = 'admin@bunrion.kr';
export const DEMO_PASSWORD = 'bunrion1234';

const DEMO_TOKEN = 'demo-admin-token'; // 고정된 값이라 코드를 고쳐 서버가 다시 켜져도 로그인이 유지된다

export const demoAuth: AdminAuth = {
  async login(email, password) {
    return email === DEMO_EMAIL && password === DEMO_PASSWORD ? DEMO_TOKEN : null;
  },
  async verify(token) {
    return token === DEMO_TOKEN;
  },
};
