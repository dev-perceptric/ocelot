import { openapi } from "@/lib/apiDocs/openapi";

// The OpenAPI file. Any website may read it, because tools such as Swagger's editor load it from the browser.
export const dynamic = "force-static";
export const GET = () => Response.json(openapi(), { headers: { "Access-Control-Allow-Origin": "*" } });
