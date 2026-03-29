package tn.esprit.pi_back.services;

import tn.esprit.pi_back.dto.UpdateProfileRequest;
import tn.esprit.pi_back.entities.User;

import java.util.List;

public interface UserService
{

        User create(User user);
        User update(Long id, User user);
        User getById(Long id);
        User getByEmail(String email);
        User updateMyProfile(String email, UpdateProfileRequest request);
        List<User> getAll();
        void delete(Long id);
}

