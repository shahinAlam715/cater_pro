/**
 * Profile-photo upload proxy → ImgBB.
 *
 * The browser never sees `IMAGEBB_API_KEY` (it lives in `apps/web/.env` and
 * is only read here, server-side). The client POSTs a `multipart/form-data`
 * `file`, we forward it to `https://api.imgbb.com/1/upload`, and return the
 * hosted URL for Better Auth (`authClient.updateUser({ image })`).
 *
 * Guarded by the Better Auth session cookie — weak (the real protection is
 * the server-held key), but enough to stop anonymous quota burn.
 */

const MAX_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);

const SESSION_COOKIES = [
  "better-auth.session_token",
  "__Secure-better-auth.session_token",
  "__Host-better-auth.session_token",
] as const;

function hasSessionCookie(request: Request): boolean {
  const cookie = request.headers.get("cookie") ?? "";
  return SESSION_COOKIES.some((name) => cookie.includes(`${name}=`));
}

export async function POST(request: Request): Promise<Response> {
  if (!hasSessionCookie(request)) {
    return Response.json(
      { error: { code: "UNAUTHENTICATED", message: "Sign in to upload an image." } },
      { status: 401 },
    );
  }

  const key = process.env.IMAGEBB_API_KEY;
  if (!key) {
    return Response.json(
      { error: { code: "CONFIG_ERROR", message: "Image uploads are not configured." } },
      { status: 500 },
    );
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return Response.json(
      { error: { code: "VALIDATION_ERROR", message: "Expected multipart/form-data." } },
      { status: 400 },
    );
  }

  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return Response.json(
      { error: { code: "VALIDATION_ERROR", message: "Choose an image to upload." } },
      { status: 400 },
    );
  }
  if (!ALLOWED_TYPES.has(file.type)) {
    return Response.json(
      {
        error: {
          code: "VALIDATION_ERROR",
          message: "Only JPEG, PNG, WebP, or GIF images are allowed.",
        },
      },
      { status: 400 },
    );
  }
  if (file.size > MAX_BYTES) {
    return Response.json(
      { error: { code: "VALIDATION_ERROR", message: "Image must be 5 MB or smaller." } },
      { status: 400 },
    );
  }

  // ImgBB accepts the raw image bytes or a base64 string in `image`.
  const bytes = Buffer.from(await file.arrayBuffer());
  const payload = new FormData();
  payload.append("image", bytes.toString("base64"));
  payload.append("name", file.name.replace(/\.[^.]+$/, "") || "caterpro-profile");

  let upstream: Response;
  try {
    upstream = await fetch(`https://api.imgbb.com/1/upload?key=${encodeURIComponent(key)}`, {
      method: "POST",
      body: payload,
    });
  } catch {
    return Response.json(
      { error: { code: "SERVICE_UNAVAILABLE", message: "Could not reach the image host." } },
      { status: 502 },
    );
  }

  const result = (await upstream.json().catch(() => null)) as
    | { error?: { message?: string }; data?: { url?: string; display_url?: string } }
    | null;

  if (!upstream.ok) {
    // Forward ImgBB's own reason (it never contains the key) so failures
    // like a revoked/forbidden key are diagnosable from the toast.
    const reason = result?.error?.message;
    return Response.json(
      {
        error: {
          code: "SERVICE_UNAVAILABLE",
          message: reason
            ? `The image host rejected the upload: ${reason}`
            : "The image host rejected the upload.",
        },
      },
      { status: 502 },
    );
  }

  const url = result?.data?.url ?? result?.data?.display_url;
  if (!url) {
    return Response.json(
      { error: { code: "SERVICE_UNAVAILABLE", message: "The image host returned no URL." } },
      { status: 502 },
    );
  }

  return Response.json({ url });
}
