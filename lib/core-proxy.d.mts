export function proxyCore(request: Request, parts: string[], options?: { origin?: string; production?: boolean; fetchImpl?: typeof fetch }): Promise<Response>;
