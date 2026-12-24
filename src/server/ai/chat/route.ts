import { GUEST_USER_ID, USER_ID_COOKIE, msg } from "@/lib/config/constants";
import { verifyUserId } from "@/lib/utils/session-cookie";
import { parseCookie } from "cookie";
import { assertGuestOwnPurposeAccess } from "@/server/auth/guest-consent.service";
import {
  finalizeTaskBody,
  forwardBody,
  streamBody,
  taskIdParams,
  titleGenerationBody,
  triggerImggenBody,
  triggerImgTaskBody,
  triggerLlmBody,
  triggerSimilarityBody,
  webSearchBody,
  fetchPageBody,
  GUEST_REQUEST_MAX_MB,
  REQUEST_MAX_MB,
} from "@/lib/validation/chat";
import {
  assertGuestFreeModel,
  resolveChatApiKey,
} from "@/server/billing/token/best-key.service";
import { getUserId } from "@/server/constants";
import { serverEnv } from "@/server/env";
import { rateLimit } from "@/server/rate-limit";
import { Elysia, status } from "elysia";
import { generateInlayImage } from "./media/inlay.service";
import {
  fetchVideoTaskStatus,
  finalizeVideoTask,
  submitVideoTask,
} from "./media/task.service";
import { generateChatTitle, truncateToTitle } from "./title.service";
import { runTriggerLLM, runTriggerSimilarity } from "./trigger-ops.service";
import { streamMedia } from "./media/stream.service";
import { forwardChatCompletions } from "./forward.service";
import {
  customForwardPath,
  forwardCustomMedia,
  forwardCustomProvider,
} from "./custom-forward.service";
import { abortStream, tailStream } from "./stream-buffer";
import { mirrorTail, publishAbort } from "./stream-mirror";
import { isWebSearchQuotaSpent, resolveWebSearch } from "./web-search.service";
import { fetchPage } from "./tools/fetch-page.service";
import { attributeSpeakers } from "@/server/ai/voice/speakers.service";
import { voiceSpeakersBody } from "@/lib/validation/voice";

const customForwardLimit = rateLimit("chat-custom-forward", 120);
const voiceSpeakersLimit = rateLimit("voice-speakers", 30);

function requireMember(userId: number) {
  if (userId === GUEST_USER_ID) throw status(401, msg("ERRORS.UNAUTHORIZED"));
}
const resumeLimit = rateLimit("chat-resume", 60);

const BODY_CAPPED = /\/chat\/(custom-)?forward\/chat\/completions$/;
const MB = 1024 * 1024;

// Before the body is read: both proxies parse it whole, so the size is decided
// on the header and large attachments are for signed-in users only.
async function capRequestBody(request: Request) {
  if (!BODY_CAPPED.test(new URL(request.url).pathname)) return;
  const header = request.headers.get("content-length");
  if (header === null) return status(411);
  const size = Number(header);
  if (size <= GUEST_REQUEST_MAX_MB * MB) return;
  if (size > REQUEST_MAX_MB * MB)
    return status(413, msg("ERRORS.REQUEST_TOO_LARGE"));
  const cookies = parseCookie(request.headers.get("cookie") ?? "");
  if ((await verifyUserId(cookies[USER_ID_COOKIE])) === null)
    return status(413, msg("ERRORS.LARGE_UPLOAD_LOGIN"));
}

export const chatRoute = new Elysia({ prefix: "/chat" })
  .onRequest(({ request }) => capRequestBody(request))

  // Open to guests by design; the caller's own Authorization is what stops this
  // being a free open relay. No chat key is resolved, logged or stored here.
  .post(
    "/custom-forward/chat/completions",
    async ({ request, cookie }) => {
      return forwardCustomProvider({
        targetBase: request.headers.get("x-proxy-target"),
        path: "/chat/completions",
        method: "POST",
        authorization: request.headers.get("authorization"),
        body: await request.text(),
        signal: request.signal,
        resumeFor: await getUserId(cookie, true),
      });
    },
    { beforeHandle: customForwardLimit },
  )

  .get(
    "/custom-forward/models",
    async ({ request }) => {
      return forwardCustomProvider({
        targetBase: request.headers.get("x-proxy-target"),
        path: "/models",
        method: "GET",
        authorization: request.headers.get("authorization"),
        signal: request.signal,
      });
    },
    { beforeHandle: customForwardLimit },
  )

  // Signed-in only: unlike the endpoints above, a result URL is not checked by
  // the provider's own key, so a guest would have an open download relay.
  .get(
    "/custom-forward/media",
    async ({ request, query, cookie }) => {
      requireMember((await getUserId(cookie, true)) ?? GUEST_USER_ID);
      return forwardCustomMedia({
        targetBase: request.headers.get("x-proxy-target"),
        url: typeof query.url === "string" ? query.url : null,
        authorization: request.headers.get("authorization"),
        signal: request.signal,
      });
    },
    { beforeHandle: customForwardLimit },
  )

  .get(
    "/custom-forward/*",
    async ({ request }) => {
      return forwardCustomProvider({
        targetBase: request.headers.get("x-proxy-target"),
        path: customForwardPath(request),
        method: "GET",
        authorization: request.headers.get("authorization"),
        signal: request.signal,
      });
    },
    { beforeHandle: customForwardLimit },
  )

  .post(
    "/custom-forward/*",
    async ({ request }) => {
      return forwardCustomProvider({
        targetBase: request.headers.get("x-proxy-target"),
        path: customForwardPath(request),
        method: "POST",
        authorization: request.headers.get("authorization"),
        body: await request.arrayBuffer(),
        contentType: request.headers.get("content-type"),
        signal: request.signal,
      });
    },
    { beforeHandle: customForwardLimit },
  )

  // The rest of a reply whose connection dropped, from byte `from` on: from
  // this process's buffer, else from the Redis mirror when one is configured.
  .get(
    "/resume/:id",
    async ({ params, query, cookie }) => {
      const userId = (await getUserId(cookie, true)) ?? GUEST_USER_ID;
      const from = Math.max(0, Number(query.from) || 0);
      const body =
        tailStream(params.id, userId, from) ??
        (await mirrorTail(params.id, userId, from));
      if (!body) return new Response(null, { status: 404 });
      return new Response(body, {
        headers: { "content-type": "text/event-stream" },
      });
    },
    { beforeHandle: resumeLimit },
  )

  .delete(
    "/resume/:id",
    async ({ params, cookie }) => {
      const userId = (await getUserId(cookie, true)) ?? GUEST_USER_ID;
      if (!abortStream(params.id, userId)) publishAbort(params.id, userId);
      return { success: true };
    },
    { beforeHandle: resumeLimit },
  )

  // Ordering is load-bearing: routes above must NOT resolve a chat key.
  // A request running on the guest key is a guest's request, whatever user-id
  // cookie came with it: an expired or dropped access_token kept a real user id,
  // so every guest gate keyed on userId waved it through on the shared key.
  .resolve(async ({ cookie }) => {
    const apiKey = await resolveChatApiKey(cookie);
    const cookieUser = await getUserId(cookie, true);
    const onGuestKey = apiKey === serverEnv.guestApiKey;
    return {
      apiKey,
      userId: onGuestKey ? GUEST_USER_ID : (cookieUser ?? GUEST_USER_ID),
      sessionExpired: onGuestKey && cookieUser !== null,
    };
  })

  .post(
    "/voice-speakers",
    async ({ body, apiKey, userId }) => {
      requireMember(userId);
      return { success: true, data: await attributeSpeakers(apiKey, body) };
    },
    { body: voiceSpeakersBody, beforeHandle: voiceSpeakersLimit },
  )

  .post(
    "/title",
    async ({ body, cookie, apiKey, userId }) => {
      await assertGuestFreeModel(userId, body.model);
      // The title model is billed separately, so it needs its own guest check.
      await assertGuestFreeModel(userId, body.titleModel);
      await assertGuestOwnPurposeAccess(cookie, userId, body.model);
      await assertGuestOwnPurposeAccess(cookie, userId, body.titleModel);
      // A guest's text may only reach a model the guest consented to, so the
      // free trio is off the table and the chat model titles its own chat.
      const titleModel =
        body.titleModel ?? (userId === GUEST_USER_ID ? body.model : undefined);
      if (userId === GUEST_USER_ID && !titleModel)
        return { success: true, data: { title: truncateToTitle(body.text) } };
      const data = await generateChatTitle(apiKey, body.text, {
        titleModel,
        titleGroup: body.titleGroup,
        titlePrompt: body.titlePrompt,
      });
      return { success: true, data };
    },
    { body: titleGenerationBody },
  )

  .post(
    "/stream",
    async ({ body, cookie, apiKey, userId }) => {
      await assertGuestFreeModel(userId, body.model);
      await assertGuestOwnPurposeAccess(cookie, userId, body.model);
      return streamMedia(apiKey, body);
    },
    { body: streamBody },
  )

  .post(
    "/forward/chat/completions",
    async ({ body, cookie, request, apiKey, userId, sessionExpired }) => {
      await assertGuestOwnPurposeAccess(
        cookie,
        userId,
        typeof body.model === "string" ? body.model : undefined,
      );
      return forwardChatCompletions({
        apiKey,
        userId,
        sessionExpired,
        body,
        requestId: request.headers.get("x-request-id"),
        group: request.headers.get("x-group"),
      });
    },
    { body: forwardBody },
  )

  .get("/web-search/status", async () => ({
    success: true,
    data: { quotaSpent: await isWebSearchQuotaSpent() },
  }))

  .post(
    "/web-search",
    async ({ body, userId }) => {
      return {
        success: true,
        data: await resolveWebSearch(userId, body.text, {
          engine: body.engine ?? "auto",
          contextSize: body.contextSize ?? "medium",
        }),
      };
    },
    // Every call spends a Tavily credit.
    { body: webSearchBody, beforeHandle: rateLimit("chat-web-search", 20) },
  )

  .post(
    "/tools/fetch-page",
    async ({ body, userId }) => {
      requireMember(userId);
      return { success: true, data: await fetchPage(body) };
    },
    { body: fetchPageBody, beforeHandle: rateLimit("chat-tool-fetch", 30) },
  )

  .post(
    "/trigger-op/llm",
    async ({ body, cookie, apiKey, userId }) => {
      requireMember(userId);
      await assertGuestOwnPurposeAccess(cookie, userId, body.model);
      const data = await runTriggerLLM(
        apiKey,
        body.model,
        body.prompt,
        body.group,
      );
      return { success: true, data };
    },
    { body: triggerLlmBody },
  )
  .post(
    "/trigger-op/similarity",
    async ({ body, apiKey, userId }) => {
      requireMember(userId);
      const data = await runTriggerSimilarity(apiKey, body.source, body.values);
      return { success: true, data };
    },
    { body: triggerSimilarityBody },
  )
  .post(
    "/trigger-op/imggen",
    async ({ body, apiKey, userId }) => {
      requireMember(userId);
      const data = await generateInlayImage(apiKey, body.prompt, {
        model: body.model,
        group: body.group,
        air: body.air,
        negative: body.negative,
        references: body.references,
      });
      return { success: true, data };
    },
    { body: triggerImggenBody },
  )
  .post(
    "/trigger-op/imgtask",
    async ({ body, apiKey, userId }) => {
      requireMember(userId);
      const data = await submitVideoTask(
        apiKey,
        body.model,
        body.prompt,
        body.group,
      );
      return { success: true, data };
    },
    { body: triggerImgTaskBody },
  )

  .get(
    "/task/:taskId",
    async ({ params, apiKey }) => {
      const data = await fetchVideoTaskStatus(apiKey, params.taskId);
      return { success: true, data };
    },
    { params: taskIdParams },
  )

  // The result URL comes from the caller's own task on the gateway, never from
  // the request: a caller-chosen URL made this an anonymous 50 MB fetcher.
  .post(
    "/task/finalize",
    async ({ body, apiKey }) => {
      const data = await finalizeVideoTask(apiKey, body.taskId);
      return { success: true, data };
    },
    {
      body: finalizeTaskBody,
      beforeHandle: rateLimit("chat-task-finalize", 30),
    },
  );
