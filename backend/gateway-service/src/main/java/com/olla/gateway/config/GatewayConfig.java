package com.olla.gateway.config;

import org.springframework.cloud.gateway.route.RouteLocator;
import org.springframework.cloud.gateway.route.builder.RouteLocatorBuilder;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;

import com.olla.gateway.filter.AuthenticationFilter;

@Configuration
public class GatewayConfig {

	private final AuthenticationFilter filter;

	public GatewayConfig(AuthenticationFilter filter) {
		this.filter = filter;
	}

	@Bean
	public RouteLocator routes(RouteLocatorBuilder builder) {
		System.out.println("inside routes");

		return builder.routes().route("chatbot-service", r -> r.path("/api/chat/**").filters(
				f -> f.circuitBreaker(c -> c.setName("chatbotCircuitBreaker").setFallbackUri("forward:/fallback/chatbot"))
						.filter(new RemoveDuplicateHeadersFilter())
						.filter((exchange, chain) -> {
							if (exchange.getRequest().getMethod() == HttpMethod.OPTIONS) {
								exchange.getResponse().setStatusCode(HttpStatus.OK);
								return exchange.getResponse().setComplete();
							}
							return chain.filter(exchange);
						}))
				.uri("http://chatbot-service:9083"))

				.route("document-service", r -> r.path("/api/document/**")
						.filters(f -> f.circuitBreaker(
								c -> c.setName("documentCircuitBreaker").setFallbackUri("forward:/fallback/document"))
								.filter(new RemoveDuplicateHeadersFilter())
								.filter((exchange, chain) -> {
									if (exchange.getRequest().getMethod() == HttpMethod.OPTIONS) {
										exchange.getResponse().setStatusCode(HttpStatus.OK);
										return exchange.getResponse().setComplete();
									}
									return chain.filter(exchange);
								}))
						.uri("http://document-service:9084"))
				
				.route("resume-service", r -> r.path("/api/resume/**")
						.filters(f -> f.circuitBreaker(
								c -> c.setName("resumeCircuitBreaker").setFallbackUri("forward:/fallback/resume"))
								.filter(new RemoveDuplicateHeadersFilter())
								.filter((exchange, chain) -> {
									if (exchange.getRequest().getMethod() == HttpMethod.OPTIONS) {
										exchange.getResponse().setStatusCode(HttpStatus.OK);
										return exchange.getResponse().setComplete();
									}
									return chain.filter(exchange);
								}))
						.uri("http://resume-service:9085"))

				.route("auth-service", r -> r.path("/api/auth/**").filters(f -> f
						.circuitBreaker(c -> c.setName("authCircuitBreaker").setFallbackUri("forward:/fallback/auth"))
						.filter(new RemoveDuplicateHeadersFilter())
						.filter((exchange, chain) -> {
							if (exchange.getRequest().getMethod() == HttpMethod.OPTIONS) {
								exchange.getResponse().setStatusCode(HttpStatus.OK);
								return exchange.getResponse().setComplete();
							}
							return chain.filter(exchange);
						})).uri("http://auth-service:9081"))

				.build();
	}
}
