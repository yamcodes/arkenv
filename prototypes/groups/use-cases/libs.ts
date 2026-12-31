// Stand-ins for a mail library and a database driver, with their usual option names
export const createMailer = (options: {
	host: string;
	port: number;
	user: string;
	pass: string;
}) => `mailer for ${options.host}:${options.port}`;
export const createPool = (options: {
	host: string;
	user: string;
	password: string;
	max: number;
}) => `pool of ${options.max} on ${options.host}`;
