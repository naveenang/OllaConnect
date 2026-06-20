package com.olla.gateway.config;

import java.util.Set;
import java.util.function.Predicate;

import org.springframework.http.HttpMethod;
import org.springframework.http.server.reactive.ServerHttpRequest;
import org.springframework.stereotype.Component;

@Component
public class RouterValidator {

    public static final Set<String> openApiEndpoints = Set.of(
        "api/auth/register", 
        "api/auth/signin"
    );

    public Predicate<ServerHttpRequest> isSecured = request -> {
        // Allow all OPTIONS requests (CORS preflight) without authentication
        if (request.getMethod() == HttpMethod.OPTIONS) {
            return false;
        }
        
        // Check if endpoint is in open list
        return openApiEndpoints.stream()
                .noneMatch(uri -> request.getURI().getPath().contains(uri));
    };
}

