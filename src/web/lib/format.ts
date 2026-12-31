type SignDisplay = "auto" | "always" | "exceptZero" | "never";

type CurrencyFormatOptions = {
	signDisplay?: SignDisplay;
};

/**
 * Formats an integer amount of cents as currency.
 *
 * Uses the default currency symbol display (e.g. "$3,200.00"), an explicit
 * "en-US" locale, and signDisplay "exceptZero" by default so positive
 * transaction amounts render as "+$2,500.00" and zero as "$0.00".
 *
 * Falls back to a plain code + two-decimal string when the stored currency
 * code is not a valid ISO 4217 code.
 */
export function formatCurrency(
	cents: number,
	currency = "USD",
	options: CurrencyFormatOptions = {},
): string {
	const code = (currency || "USD").trim().toUpperCase() || "USD";
	const amount = (Number.isFinite(cents) ? cents : 0) / 100;

	try {
		const formatOptions: Intl.NumberFormatOptions & { signDisplay: SignDisplay } = {
			style: "currency",
			currency: code,
			signDisplay: options.signDisplay ?? "exceptZero",
		};

		return new Intl.NumberFormat("en-US", formatOptions).format(amount);
	} catch {
		return `${code} ${amount.toFixed(2)}`;
	}
}
