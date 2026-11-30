import 'dart:convert';
import 'dart:io';

import 'package:cookie_jar/cookie_jar.dart';
import 'package:dio/dio.dart';
import 'package:dio_cookie_manager/dio_cookie_manager.dart';
import 'package:path_provider/path_provider.dart';

import '../config/app_config.dart';
import 'api_exception.dart';
import 'session_store.dart';

typedef UnauthorizedHandler = void Function();

/// Cliente HTTP central: cookies de sesión, CSRF en mutaciones y errores tipados.
class ApiClient {
  ApiClient({
    required AppConfig config,
    required SessionStore sessionStore,
    Dio? dio,
    CookieJar? cookieJar,
  }) : _config = config,
       _sessionStore = sessionStore,
       _dio = dio ?? Dio(),
       _cookieJar = cookieJar;

  final AppConfig _config;
  final SessionStore _sessionStore;
  final Dio _dio;
  CookieJar? _cookieJar;
  UnauthorizedHandler? onUnauthorized;
  bool _ready = false;

  Dio get dio => _dio;

  Future<void> initialize() async {
    if (_ready) return;
    _cookieJar ??= PersistCookieJar(
      storage: FileStorage('${(await getApplicationSupportDirectory()).path}/nt_cookies'),
    );
    _dio.options = BaseOptions(
      baseUrl: _config.apiBaseUrl,
      connectTimeout: const Duration(seconds: 15),
      receiveTimeout: const Duration(seconds: 30),
      headers: {'Accept': 'application/json', 'Content-Type': 'application/json'},
      validateStatus: (status) => status != null && status < 500,
    );
    _dio.interceptors.clear();
    _dio.interceptors.add(CookieManager(_cookieJar!));
    _dio.interceptors.add(
      InterceptorsWrapper(
        onRequest: (options, handler) async {
          if (!_isSafeMethod(options.method)) {
            final csrf = await _resolveCsrf();
            if (csrf != null && csrf.isNotEmpty) {
              options.headers['X-CSRF-Token'] = csrf;
            }
          }
          handler.next(options);
        },
        onResponse: (response, handler) {
          if (response.statusCode == 401) {
            onUnauthorized?.call();
          }
          handler.next(response);
        },
        onError: (error, handler) {
          if (error.response?.statusCode == 401) {
            onUnauthorized?.call();
          }
          handler.next(error);
        },
      ),
    );
    _ready = true;
  }

  Future<void> saveCsrf(String token) => _sessionStore.saveCsrf(token);

  Future<void> clearSessionArtifacts() async {
    await _sessionStore.clear();
    await _cookieJar?.deleteAll();
  }

  Future<T> getJson<T>(
    String path, {
    Map<String, dynamic>? query,
    required T Function(dynamic data) parse,
  }) async {
    await initialize();
    try {
      final response = await _dio.get<dynamic>(path, queryParameters: query);
      final parsed = _parseResponse(response, parse);
      return parsed;
    } on DioException catch (e) {
      throw _mapDio(e);
    }
  }

  Future<T> postJson<T>(
    String path, {
    Object? body,
    required T Function(dynamic data) parse,
  }) async {
    await initialize();
    try {
      final response = await _dio.post<dynamic>(path, data: body);
      final parsed = _parseResponse(response, parse);
      return parsed;
    } on DioException catch (e) {
      throw _mapDio(e);
    }
  }

  T _parseResponse<T>(Response<dynamic> response, T Function(dynamic data) parse) {
    final status = response.statusCode ?? 0;
    if (status == 401) {
      throw ApiException(
        message: 'La sesión expiró o no es válida. Inicia sesión de nuevo.',
        statusCode: 401,
        isUnauthorized: true,
      );
    }
    if (status == 403) {
      throw ApiException(
        message: _messageFromBody(response.data) ?? 'No tienes permiso para esta operación.',
        statusCode: 403,
      );
    }
    if (status == 409) {
      throw ApiException(
        message: _messageFromBody(response.data) ?? 'El código anónimo ya existe.',
        statusCode: 409,
        isConflict: true,
      );
    }
    if (status >= 400) {
      throw ApiException(
        message: _messageFromBody(response.data) ?? 'La solicitud no pudo completarse.',
        statusCode: status,
      );
    }
    return parse(response.data);
  }

  ApiException _mapDio(DioException error) {
    if (error.type == DioExceptionType.connectionTimeout ||
        error.type == DioExceptionType.receiveTimeout ||
        error.type == DioExceptionType.sendTimeout ||
        error.type == DioExceptionType.connectionError ||
        error.error is SocketException) {
      return ApiException(
        message: 'Sin conexión con el servidor. Comprueba la red y API_BASE_URL.',
        isNetworkError: true,
      );
    }
    final status = error.response?.statusCode;
    if (status == 401) {
      return ApiException(
        message: 'La sesión expiró o no es válida. Inicia sesión de nuevo.',
        statusCode: 401,
        isUnauthorized: true,
      );
    }
    return ApiException(
      message: _messageFromBody(error.response?.data) ?? 'Error de comunicación con la API.',
      statusCode: status,
    );
  }

  Future<String?> _resolveCsrf() async {
    final stored = await _sessionStore.readCsrf();
    if (stored != null && stored.isNotEmpty) return stored;
    final jar = _cookieJar;
    if (jar == null) return null;
    final uri = Uri.parse(_config.apiBaseUrl);
    final cookies = await jar.loadForRequest(uri);
    for (final cookie in cookies) {
      if (cookie.name == 'neurotemprano_csrf') {
        return cookie.value;
      }
    }
    // La cookie CSRF se publica con path=/; también consultar el origen raíz.
    final root = uri.replace(path: '/', query: '', fragment: '');
    final rootCookies = await jar.loadForRequest(root);
    for (final cookie in rootCookies) {
      if (cookie.name == 'neurotemprano_csrf') {
        return cookie.value;
      }
    }
    return null;
  }

  static bool _isSafeMethod(String method) {
    final upper = method.toUpperCase();
    return upper == 'GET' || upper == 'HEAD' || upper == 'OPTIONS';
  }

  static String? _messageFromBody(dynamic data) {
    if (data == null) return null;
    if (data is String && data.isNotEmpty) return data;
    if (data is Map) {
      final message = data['message'];
      if (message is String) return message;
      if (message is List) {
        return message.map((e) => e.toString()).join(' ');
      }
    }
    try {
      return jsonEncode(data);
    } catch (_) {
      return null;
    }
  }
}
