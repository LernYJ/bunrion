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
  if (!(await isAdminRequest(req))) {
    const body: ErrorResponse = { error: LOGIN_REQUIRED };
    res.status(401).json(body);
    return;
  }
  res.locals.isAdmin = true; // 라우터는 이 값이 있을 때만 좌표를 넣는다
  next();
}
