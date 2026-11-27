export function resolveTokenValue(
  rawValue: string | number,
  tokensRoot: Record<string, unknown>,
  visited: Set<string> = new Set(),
): string {
  if (typeof rawValue !== "string") {
    return String(rawValue)
  }

  const aliasMatch = rawValue.trim().match(/^\{([^}]+)\}$/)
  if (!aliasMatch) {
    return rawValue
  }

  const aliasPath = aliasMatch[1]
  if (visited.has(aliasPath)) {
    throw new Error(
      `Zyklische Alias-Referenz in tokens.json entdeckt: "${aliasPath}" (Kette: ${[...visited, aliasPath].join(" -> ")})`,
    )
  }

  const segments = aliasPath.split(".")
  let current: unknown = tokensRoot
  for (const segment of segments) {
    if (typeof current !== "object" || current === null || !(segment in current)) {
      throw new Error(
        `Ungültige Alias-Referenz: "{${aliasPath}}" konnte in tokens.json nicht aufgelöst werden. Segment "${segment}" existiert nicht.`,
      )
    }
    current = (current as Record<string, unknown>)[segment]
  }

  if (typeof current !== "object" || current === null || !("$value" in current)) {
    throw new Error(
      `Ungültige Alias-Referenz: "{${aliasPath}}" verweist auf keinen gültigen DTCG-Leaf mit $value.`,
    )
  }

  const nextVisited = new Set(visited)
  nextVisited.add(aliasPath)

  return resolveTokenValue((current as { $value: string | number }).$value, tokensRoot, nextVisited)
}
