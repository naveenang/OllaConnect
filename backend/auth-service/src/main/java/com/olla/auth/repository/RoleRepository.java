package com.olla.auth.repository;

import java.util.Optional;

import org.springframework.data.mongodb.repository.MongoRepository;

import com.olla.auth.model.Role;
import com.olla.auth.model.UserRole;

public interface RoleRepository extends MongoRepository<Role, String> {

	Optional<Role> findByName(UserRole name);

}
