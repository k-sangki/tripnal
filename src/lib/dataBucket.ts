/** R2 버킷(DATA) 읽고 쓰기 (서버 전용, 알림 저장용) */
export interface Bucket {
  get(key: string): Promise<{ json<T>(): Promise<T> } | null>;
  put(key: string, value: string, options?: { httpMetadata?: { contentType?: string } }): Promise<unknown>;
  delete(key: string): Promise<void>;
}

export async function dataBucket(): Promise<Bucket> {
  const { getCloudflareContext } = await import("@opennextjs/cloudflare");
  const env = (await getCloudflareContext({ async: true })).env as unknown as { DATA?: Bucket };
  if (!env.DATA) throw new Error("R2 바인딩(DATA)이 없음");
  return env.DATA;
}
