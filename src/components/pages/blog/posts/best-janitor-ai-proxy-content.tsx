import { PostSections } from "@/components/pages/blog/post-sections";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { APP_VALUES } from "@/lib/config/constants";
import { getTranslations } from "next-intl/server";

const PROVIDERS = [
  { id: "OPENROUTER", name: "OpenRouter" },
  { id: "ANONROUTER", name: "AnonRouter" },
  { id: "LITEROUTER", name: "LiteRouter" },
  { id: "ELECTRONHUB", name: "Electron Hub" },
  { id: "UNOROUTER", name: APP_VALUES.appName },
  { id: "TOKENREPLY", name: "TokenReply" },
  { id: "LLM7", name: "LLM7" },
  { id: "NVIDIA", name: "NVIDIA NIM" },
  { id: "NANOGPT", name: "NanoGPT" },
  { id: "DEEPSEEK", name: "DeepSeek" },
] as const;

const COLUMNS = ["FREE", "PAY", "NOTE"] as const;

async function ProxyTable() {
  const t = await getTranslations("BLOG.POSTS.BEST_JANITOR_AI_PROXY");
  return (
    <div className="not-prose my-6">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="px-1 text-start whitespace-normal">
              {t("TABLE_PROVIDER")}
            </TableHead>
            {COLUMNS.map((column) => (
              <TableHead
                key={column}
                className="px-1 py-2 text-start whitespace-normal"
              >
                {t(`TABLE_${column}`)}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {PROVIDERS.map((provider) => (
            <TableRow key={provider.id}>
              <TableCell className="px-1 align-top text-xs font-medium whitespace-normal sm:text-sm">
                {provider.name}
              </TableCell>
              {COLUMNS.map((column) => (
                <TableCell
                  key={column}
                  className="px-1 align-top text-xs whitespace-normal sm:text-sm"
                >
                  {t(`${provider.id}_${column}`)}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

export function BestJanitorAiProxyContent() {
  return (
    <PostSections
      slug="best-janitor-ai-proxy"
      after={{ options: <ProxyTable /> }}
    />
  );
}
