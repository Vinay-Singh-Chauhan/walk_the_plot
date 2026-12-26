package com.walktheplot.bootstrap.adapter.in.web;

import jakarta.servlet.http.HttpServletRequest;
import java.net.InetAddress;
import java.net.UnknownHostException;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.regex.Pattern;

/**
 * Finds the client address used as the rate-limit key.
 *
 * <p>{@code X-Forwarded-For} is honoured only when the direct peer is a configured trusted proxy.
 * The header is then read right to left, skipping trusted proxies; the first untrusted hop is the
 * client. A forged left-most entry therefore never wins: in production the host nginx overwrites
 * the header with the real peer, and the web container appends itself.
 *
 * <p>Only IP literals are parsed. Host names are never resolved, so no header can trigger a DNS lookup.
 */
public final class RateLimitClientIp {

	private static final Pattern IPV4 = Pattern.compile("^\\d{1,3}(\\.\\d{1,3}){3}$");

	private static final Pattern IPV6 = Pattern.compile("^[0-9A-Fa-f:.]{2,45}$");

	private final List<Cidr> trustedProxies;

	public RateLimitClientIp(List<String> trustedProxies) {
		List<Cidr> parsed = new ArrayList<>();
		for (String entry : trustedProxies) {
			if (entry != null && !entry.isBlank()) {
				parsed.add(Cidr.parse(entry.trim()));
			}
		}
		this.trustedProxies = List.copyOf(parsed);
	}

	public String resolve(HttpServletRequest request) {
		String peer = request.getRemoteAddr();
		Optional<InetAddress> peerAddress = parseLiteral(peer);
		if (peerAddress.isEmpty() || !isTrusted(peerAddress.get())) {
			return peer;
		}
		String forwarded = request.getHeader("X-Forwarded-For");
		if (forwarded == null || forwarded.isBlank()) {
			return peer;
		}
		String[] hops = forwarded.split(",");
		String nearestTrusted = peer;
		for (int i = hops.length - 1; i >= 0; i--) {
			String hop = hops[i].trim();
			Optional<InetAddress> address = parseLiteral(hop);
			if (address.isEmpty()) {
				// Garbage in the header: fall back to the nearest hop we can vouch for.
				return nearestTrusted;
			}
			if (!isTrusted(address.get())) {
				return address.get().getHostAddress();
			}
			nearestTrusted = address.get().getHostAddress();
		}
		return nearestTrusted;
	}

	boolean isTrusted(InetAddress address) {
		for (Cidr cidr : trustedProxies) {
			if (cidr.contains(address)) {
				return true;
			}
		}
		return false;
	}

	static Optional<InetAddress> parseLiteral(String value) {
		if (value == null) {
			return Optional.empty();
		}
		String v = value.trim();
		if (v.startsWith("[") && v.endsWith("]")) {
			v = v.substring(1, v.length() - 1);
		}
		boolean literal = IPV4.matcher(v).matches() || (v.indexOf(':') >= 0 && IPV6.matcher(v).matches());
		if (!literal) {
			return Optional.empty();
		}
		try {
			// A literal never causes a lookup.
			return Optional.of(InetAddress.getByName(v));
		}
		catch (UnknownHostException ex) {
			return Optional.empty();
		}
	}

	record Cidr(byte[] network, int prefix) {

		static Cidr parse(String text) {
			String[] parts = text.split("/", 2);
			InetAddress address = parseLiteral(parts[0])
				.orElseThrow(() -> new IllegalArgumentException("Not an IP address or CIDR: " + text));
			byte[] bytes = address.getAddress();
			int prefix = (parts.length == 2) ? Integer.parseInt(parts[1].trim()) : bytes.length * 8;
			if (prefix < 0 || prefix > bytes.length * 8) {
				throw new IllegalArgumentException("Bad prefix length in " + text);
			}
			return new Cidr(bytes, prefix);
		}

		boolean contains(InetAddress candidate) {
			byte[] bytes = candidate.getAddress();
			if (bytes.length != network.length) {
				return false;
			}
			int fullBytes = prefix / 8;
			for (int i = 0; i < fullBytes; i++) {
				if (bytes[i] != network[i]) {
					return false;
				}
			}
			int rest = prefix % 8;
			if (rest == 0) {
				return true;
			}
			int mask = (0xFF << (8 - rest)) & 0xFF;
			return (bytes[fullBytes] & mask) == (network[fullBytes] & mask);
		}

	}

}
