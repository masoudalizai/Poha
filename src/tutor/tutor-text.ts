export function formatTutorText(text: string) {
  const symbols: Record<string, string> = {
    Rightarrow: "⇒ ", rightarrow: "→ ", infty: "∞", partial: "∂", prime: "′", left: "", right: "",
    alpha: "α", beta: "β", gamma: "γ", delta: "δ", epsilon: "ε", varepsilon: "ϵ",
    lambda: "λ", sigma: "σ", phi: "ϕ", varphi: "φ", nu: "ν", chi: "χ", psi: "ψ",
    Gamma: "Γ", Sigma: "Σ", Omega: "Ω", Phi: "Φ",
    neq: "≠", ne: "≠", geq: "≥", ge: "≥", leq: "≤", equiv: "≡", div: "÷",
    sum: "∑", Delta: "Δ", tau: "τ", theta: "θ", rho: "ρ", eta: "η", pi: "π",
    times: "×", cdot: "·", approx: "≈", pm: "±", perp: "⊥", quad: "  ", qquad: "   ",
    omega: "ω", mu: "μ", to: "→", le: "≤", oplus: "⊕", int: "∫", circ: "°",
    cos: " cos ", sin: " sin ", tan: " tan ", lim: "lim", max: "max",
  };
  const subscript: Record<string, string> = {
    a: "ₐ", e: "ₑ", h: "ₕ", i: "ᵢ", j: "ⱼ", k: "ₖ", l: "ₗ", m: "ₘ",
    n: "ₙ", o: "ₒ", p: "ₚ", r: "ᵣ", s: "ₛ", t: "ₜ", u: "ᵤ", v: "ᵥ", x: "ₓ",
  };
  const numbers = "0123456789+-";
  const raised = "⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻";
  const lowered = "₀₁₂₃₄₅₆₇₈₉₊₋";
  const accents = { vec: "⃗", bar: "̄", hat: "̂" };
  const accentPattern = /\\(vec|bar|hat)(?![A-Za-z])\s*(?:\{\s*(\p{L}\p{M}*)\s*\}|(\p{L}\p{M}*))/gu;
  const addAccent = (_match: string, accent: keyof typeof accents, group: string | undefined, letter: string) =>
    " " + (group ?? letter) + accents[accent];
  const lowerSubscript = (_match: string, label: string) => {
    const characters = Array.from(label, (c) => subscript[c] ?? lowered[numbers.indexOf(c)]);
    return characters.every(Boolean) ? characters.join("") : "_(" + label + ")";
  };
  function groups(input: string) {
    // Consume innermost groups first. Bound the work for malformed model output.
    for (let depth = 0; depth < 32; depth++) {
      const next = input
        .replace(/\\sqrt\s*\{([^{}]+)\}/g, "√($1)")
        .replace(/\\[dt]?frac\s*(?:\{([^{}]+)\}|(\d))\s*(?:\{([^{}]+)\}|(\d))(\s*[\^⁰¹²³⁴⁵⁶⁷⁸⁹])?/g,
          (_, a, b, c, d, power) => {
            const top = a ?? b;
            const bottom = c ?? d;
            const quotient = top === "1" && bottom === "2" ? "½" : "(" + top + ")/(" + bottom + ")";
            return power ? "(" + quotient + ")" + power.trim() : quotient;
          })
        .replace(/\^\{([0-9+-]+)\}|\^([0-9])/g, (_match, group: string | undefined, digit: string) =>
          Array.from(group ?? digit, (c) => raised[numbers.indexOf(c)]).join(""))
        .replace(/\^\{([^{}]+)\}/g, "^($1)");
      if (input === next) break;
      input = next;
    }
    return input;
  }
  return text.replace(/^\s{0,3}#{1,6}\s+/gm, "").replace(/\*\*|__/g, "").replace(/^> ?/gm, "")
    .replace(/\\\(([\s\S]*?)\\\)|\\\[([\s\S]*?)\\\]|\$\$([\s\S]*?)\$\$|\\\$|\$(?!\s)([^$\n]*[^\s$\\])\$(?!\d)/g,
      (_, inline: string | undefined, display: string | undefined, displayDollar: string | undefined, inlineDollar: string | undefined) => {
        if (_ === "\\$") return "$";
        const formula = groups((inline ?? display ?? displayDollar ?? inlineDollar ?? "")
          .replace(/\\rm\b\s*/g, "").replace(/\\[, ]/g, " ")
          .replace(/\\%/g, "%").replace(/\^\\circ\b/g, "°")
          .replace(/\\(?:mathrm|text)\s*(?:\{([^{}]*)\}|([A-Za-z]))/g, (_match, group, letter) => group ?? letter)
          .replace(/\\([a-zA-Z]+)( ?)/g, (command: string, name: string) => symbols[name] ?? command)
          .replace(accentPattern, addAccent).replace(accentPattern, addAccent)
          .replace(/_([A-Za-z0-9])/g, lowerSubscript)
          .replace(/_\{([^{}]+)\}/g, lowerSubscript))
          .trim();
        // Keep each line of a long derivation left-to-right inside Dari or Pashto prose.
        const steps = formula.split("=");
        if (formula.length > 36 && steps.length > 2 && steps.every(step => step.trim())) {
          const [lhs, first, ...rest] = steps;
          return [lhs + "=" + first, ...rest.map(step => "= " + step.trim())]
            .map(line => "\u2066" + line + "\u2069").join("\n");
        }
        return "\u2066" + formula + "\u2069";
      });
}
