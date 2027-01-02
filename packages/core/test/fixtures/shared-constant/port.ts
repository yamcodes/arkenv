// biome-ignore lint/style/useImportType: the import must keep its inline `type`
import { type Type } from "arktype";

export type Port = Type<number>;
export const PORT = "number.port = 3000";
