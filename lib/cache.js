import { revalidateTag } from "next/cache";

export function invalidatePublicData() {
  revalidateTag("public-data");
}
