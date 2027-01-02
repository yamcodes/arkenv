import arkenv from "@/.arkenv";

export const env = arkenv({
	SECRET: "string = 'server-secret'",
	PORT: "number.port = 3000",
	NEXT_PUBLIC_GREETING: "string = 'hello'",
	NODE_ENV: "'development' | 'production' | 'test' = 'development'",
});
