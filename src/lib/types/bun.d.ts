export {};

declare global {
  var Bun: {
    S3Client: new (opts: {
      accessKeyId?: string;
      secretAccessKey?: string;
      endpoint?: string;
      bucket?: string;
    }) => {
      list(opts: { maxKeys: number; continuationToken?: string }): Promise<{
        contents?: { key: string; size?: number; lastModified?: string }[];
        isTruncated?: boolean;
        nextContinuationToken?: string;
      }>;
      write(
        key: string,
        data: string | Blob,
        opts?: { type: string },
      ): Promise<number>;
      presign(key: string, opts?: { expiresIn: number }): string;
      delete(key: string): Promise<void>;
      file(key: string): { json(): Promise<unknown> };
    };
    file(path: string): Blob;
  };
}
