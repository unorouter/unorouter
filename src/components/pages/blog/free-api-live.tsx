import { VendorIcon } from "@/components/elements/brand/vendor-icon";
import { CodeBlock } from "@/components/elements/code/code-block";
import { Link } from "@/i18n/navigation";
import { APP_VALUES } from "@/lib/config/constants";
import { modelHref } from "@/lib/utils/base";
import { getCatalog } from "@/server/models/pricing/pricing.service";
import { getTranslations } from "next-intl/server";

const LIST_LIMIT = 24;
const API_BASE = "https://api.unorouter.com/v1";

async function freeModels() {
  const catalog = await getCatalog().catch(() => null);
  return (catalog?.models ?? [])
    .filter((m) => m.is_free)
    .sort((a, b) => {
      const diff = b.release_ts - a.release_ts;
      return diff !== 0 ? diff : a.model_name.localeCompare(b.model_name);
    });
}

// Free capacity moves daily, so these posts list it from the catalog instead of naming models in copy.
export async function FreeModelsLive(props: { match?: RegExp }) {
  const t = await getTranslations();
  const all = await freeModels();
  const chat = all.filter((m) => m.chat);
  const shown = props.match
    ? chat.filter((m) => props.match?.test(m.model_name))
    : chat;
  const count = (type: string) => all.filter((m) => m.type === type).length;

  return (
    <div className="not-prose my-6">
      {!props.match && all.length > 0 && (
        <p className="mb-3 text-sm">
          {t("BLOG.FREE_LIVE.COUNT", {
            total: all.length,
            chat: chat.length,
            image: count("image"),
            embedding: count("embedding"),
          })}
        </p>
      )}
      {shown.length > 0 ? (
        <ul className="flex flex-wrap gap-2">
          {shown.slice(0, LIST_LIMIT).map((m) => (
            <li key={m.model_name}>
              <Link
                href={modelHref(m.model_name, m.vendor)}
                prefetch={false}
                className="hover:bg-muted/50 inline-flex items-center gap-2 rounded-md border px-3 py-1.5 font-mono text-xs transition-colors"
              >
                <VendorIcon vendor={m.icon || m.vendor} size={16} />
                {m.model_name}
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm">{t("BLOG.FREE_LIVE.NONE", APP_VALUES)}</p>
      )}
      <p className="text-muted-foreground mt-3 text-xs">
        {t.rich("BLOG.FREE_LIVE.NOTE", {
          ...APP_VALUES,
          models: (chunks) => (
            <Link href="/models" className="underline underline-offset-4">
              {chunks}
            </Link>
          ),
        })}
      </p>
    </div>
  );
}

export async function FreeApiExample(props: { match?: RegExp }) {
  const chat = (await freeModels()).filter((m) => m.chat);
  const model =
    chat.find((m) => props.match?.test(m.model_name))?.model_name ??
    chat[0]?.model_name ??
    "MODEL_ID:free";

  return (
    <div className="not-prose my-6 space-y-4">
      <CodeBlock
        language="python"
        code={`from openai import OpenAI

client = OpenAI(
    base_url="${API_BASE}",
    api_key="YOUR_API_KEY",
)

reply = client.chat.completions.create(
    model="${model}",
    messages=[{"role": "user", "content": "Hello"}],
)
print(reply.choices[0].message.content)`}
      />
      <CodeBlock
        language="bash"
        code={`curl ${API_BASE}/chat/completions \\
  -H "Authorization: Bearer YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"model": "${model}", "messages": [{"role": "user", "content": "Hello"}]}'`}
      />
    </div>
  );
}
