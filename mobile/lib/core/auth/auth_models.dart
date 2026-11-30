class AuthUser {
  const AuthUser({
    required this.id,
    required this.email,
    required this.displayName,
    required this.role,
  });

  final String id;
  final String email;
  final String displayName;
  final String role;

  bool get isAdmin => role == 'admin';

  factory AuthUser.fromJson(Map<String, dynamic> json) {
    return AuthUser(
      id: json['id'] as String,
      email: json['email'] as String,
      displayName: json['displayName'] as String,
      role: json['role'] as String,
    );
  }

  Map<String, dynamic> toJson() => {
    'id': id,
    'email': email,
    'displayName': displayName,
    'role': role,
  };
}

class LoginResult {
  const LoginResult({required this.user, required this.csrfToken});

  final AuthUser user;
  final String csrfToken;

  factory LoginResult.fromJson(Map<String, dynamic> json) {
    final csrf = json['csrfToken'] as String;
    return LoginResult(
      user: AuthUser.fromJson(Map<String, dynamic>.from(json)..remove('csrfToken')),
      csrfToken: csrf,
    );
  }
}
