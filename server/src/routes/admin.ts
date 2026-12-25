import { Router } from 'express';
import { z } from 'zod';
import type { AdminLoginResponse, ErrorResponse } from '../../../shared/types';
import { getAdminAuth } from '../auth/adminAuth';
import { clearLoginTries, getClientIp, startLogin } from '../auth/loginLimiter';

// /api/admin 아래의 주소들을 담당하는 라우터
export const adminRouter = Router();

const loginSchema = z.object({
  email: z.string().trim().min(1),
  password: z.string().min(1), // 비밀번호는 띄어쓰기도 글자이므로 trim하지 않는다
});

// POST /api/admin/login → { accessToken }
adminRouter.post('/login', async (req, res) => {
  const parsed = loginSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    const body: ErrorResponse = { error: '이메일과 비밀번호를 입력해 주세요.' };
    res.status(400).json(body);
    return;
  }

  const ip = getClientIp(req);
  const waitSeconds = startLogin(ip);
  if (waitSeconds > 0) {
    const body: ErrorResponse = {
      error: `로그인을 여러 번 시도했습니다. ${waitSeconds}초 뒤에 다시 시도해 주세요.`,
    };
    res.status(429).set('Retry-After', String(waitSeconds)).json(body);
    return;
  }

  const accessToken = await getAdminAuth().login(parsed.data.email, parsed.data.password);
  if (!accessToken) {
    const body: ErrorResponse = { error: '이메일 또는 비밀번호가 올바르지 않습니다.' };
    res.status(401).json(body);
    return;
  }

  clearLoginTries(ip);
  const body: AdminLoginResponse = { accessToken };
  res.json(body);
});
