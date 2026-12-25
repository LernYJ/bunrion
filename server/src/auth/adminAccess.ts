import type { NextFunction, Request, Response } from 'express';
import type { ErrorResponse } from '../../../shared/types';
import { getAdminAuth } from './adminAuth';

const LOGIN_REQUIRED = '담당자 로그인이 필요합니다.';

/** 요청에 담긴 토큰(Authorization: Bearer ...)이 담당자의 것인지 확인한다 */
export async function isAdminRequest(req: Pick<Request, 'get'>): Promise<boolean> {
  const token = /^Bearer (\S+)$/i.exec(req.get('Authorization') ?? '')?.[1];
  return token ? getAdminAuth().verify(token) : false;
}

/** 담당자만 쓰는 주소 앞에 세우는 문지기. 담당자가 아니면 401로 돌려보낸다 */
export async function requireAdmin<P>(req: Request<P>, res: Response, next: NextFunction) {
  // 임시: 담당자 화면이 아직 토큰을 보내지 않으므로, 토큰이 아예 없는 요청은 지금처럼 통과시킨다.
  // 화면 PR이 머지되면 다음 PR에서 이 두 줄을 지운다. (좌표는 담당자로 확인됐을 때만 준다)
  res.locals.isAdmin = false;
  if (!req.get('Authorization')) return next();

  if (!(await isAdminRequest(req))) {
    const body: ErrorResponse = { error: LOGIN_REQUIRED };
    res.status(401).json(body);
    return;
  }
  res.locals.isAdmin = true;
  next();
}
