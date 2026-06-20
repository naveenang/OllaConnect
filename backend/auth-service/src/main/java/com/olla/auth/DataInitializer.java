package com.olla.auth;

import java.util.HashSet;
import java.util.List;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.stereotype.Component;

import com.olla.auth.dto.SignupRequest;
import com.olla.auth.model.Role;
import com.olla.auth.model.UserRole;
import com.olla.auth.repository.RoleRepository;
import com.olla.auth.service.AuthService;

@Component
public class DataInitializer {

    @Autowired
    private AuthService authService;

    @Bean
    public CommandLineRunner initializeData(RoleRepository roleRepository,
                                            MongoTemplate mongoTemplate) {
        return args -> {

            // Check and insert roles if necessary
            if (!mongoTemplate.collectionExists("roles")
                    || mongoTemplate.findAll
                    (Role.class, "roles").isEmpty()) {

                Role adminRole = new Role(UserRole.ROLE_ADMIN);
                roleRepository.save(adminRole);
                System.out.println("Created ROLE_ADMIN");

                Role userRole = new Role(UserRole.ROLE_USER);
                roleRepository.save(userRole);
                System.out.println("Created ROLE_USER");

            } else {
                System.out.println("Roles already exist. Skipping role creation.");
            }

            // Check and insert users if necessary
            if (!mongoTemplate.collectionExists("users")) {
                SignupRequest adminUser = new SignupRequest(
                        "admin",
                        "admin@gmail.com",
                        new HashSet<>(List.of("admin")),
                        "abcd!234"
                );
                SignupRequest user = new SignupRequest(
                        "user",
                        "solutionuser@gmail.com",
                        new HashSet<>(List.of("user")),
                        "abcd!234"
                );
                authService.registerUser(adminUser);
                authService.registerUser(user);
            } else {
                System.out.println("Users already exist. Skipping user creation.");
            }

            System.out.println("Data initialization complete!");
        };
    }
}
