import type { StandardSchemaV1 } from "@repo/types";

/**
 * Shared type utilities for Next.js entry points.
 */

export type UnionToIntersection<U> = (
	U extends any
		? (k: U) => void
		: never
) extends (k: infer I) => void
	? I
	: never;

/**
 * Resolve one `extends` element: the output of a schema, or an env object as is.
 *
 * ArkType types are Standard Schemas too, so this needs no `arktype` import. The
 * `/standard` entry uses this type and must work when ArkType isn't installed.
 */
export type ResolveExtendsElement<T> =
	T extends StandardSchemaV1<infer _Input, infer Output> ? Output : T;

export type MergeExtends<TExtends extends readonly unknown[] | undefined> =
	TExtends extends readonly unknown[]
		? UnionToIntersection<ResolveExtendsElement<TExtends[number]>>
		: {};
