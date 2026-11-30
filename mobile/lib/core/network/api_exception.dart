/// Error tipado de la API NestJS o de transporte.
class ApiException implements Exception {
  ApiException({
    required this.message,
    this.statusCode,
    this.isUnauthorized = false,
    this.isConflict = false,
    this.isNetworkError = false,
  });

  final String message;
  final int? statusCode;
  final bool isUnauthorized;
  final bool isConflict;
  final bool isNetworkError;

  @override
  String toString() => message;
}
