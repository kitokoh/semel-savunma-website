import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';

import 'package:flutter/services.dart';
import 'package:dio/dio.dart' show CancelToken;
import 'package:material_ui/material_ui.dart';

import 'app_strings.dart';
import 'app_update_policy.dart';
import 'stock_api.dart';

const _updateChannel = MethodChannel('com.semelsavunma/app_update');
const _maxMetadata = 4096;
const _requestLimit = Duration(seconds: 8);

Future<Object?> _readManifest(String flavor) async {
  final client = HttpClient()..connectionTimeout = _requestLimit;
  try {
    final uri = Uri.https(
      canonicalUpdateHost,
      '/mobile-updates/v1/$flavor.json',
    );
    final request = await client.getUrl(uri).timeout(_requestLimit);
    request.followRedirects = false;
    request.headers.set(HttpHeaders.acceptHeader, 'application/json');
    final response = await request.close().timeout(_requestLimit);
    if (response.statusCode != HttpStatus.ok ||
        response.headers.contentType?.mimeType != 'application/json' ||
        response.contentLength > _maxMetadata) {
      return null;
    }
    final bytes = BytesBuilder();
    final body = await response
        .fold<BytesBuilder>(bytes, (result, chunk) {
          if (result.length + chunk.length > _maxMetadata) {
            throw const FormatException('Update metadata too large');
          }
          return result..add(chunk);
        })
        .timeout(_requestLimit);
    return jsonDecode(utf8.decode(body.takeBytes()));
  } finally {
    client.close(force: true);
  }
}

typedef _Update = ({AppUpdateStatus status, String? flavor, int? version});

Future<_Update> _check() async {
  const invalid = (
    status: AppUpdateStatus.incompatible,
    flavor: null,
    version: null,
  );
  try {
    final installed = await _updateChannel.invokeMapMethod<Object?, Object?>(
      'installed',
    );
    if (installed == null) return invalid;
    final package = installed['package'];
    final flavor = updateFlavor(package is String ? package : null);
    if (flavor == null) return invalid;
    final manifest = await _readManifest(flavor);
    final status = evaluateAppUpdate(installed, manifest);
    return (
      status: status,
      flavor: flavor,
      version: status == AppUpdateStatus.available
          ? (manifest as Map)['versionCode'] as int
          : null,
    );
  } catch (_) {
    return (status: AppUpdateStatus.unavailable, flavor: null, version: null);
  }
}

class AppUpdateCheck extends StatefulWidget {
  const AppUpdateCheck({super.key});

  @override
  State<AppUpdateCheck> createState() => _AppUpdateCheckState();
}

class _AppUpdateCheckState extends State<AppUpdateCheck> {
  static bool transferring = false;
  CancelToken? cancel;
  int? percent;
  String? message;
  bool busy = false;
  AppUpdateStatus? status;

  @override
  void dispose() {
    cancel?.cancel();
    super.dispose();
  }

  Future<void> _run() async {
    final s = AppStrings.of(context);
    setState(() {
      busy = true;
      message = null;
      percent = null;
    });
    final result = await _check();
    if (!mounted) return;
    setState(() {
      busy = false;
      status = result.status;
    });
    if (result.status != AppUpdateStatus.available) return;
    final open = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: Text(s['updateAvailable']),
        content: Text(s['updateExplanation']),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: Text(MaterialLocalizations.of(context).cancelButtonLabel),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(context, true),
            child: Text(s['updateInstall']),
          ),
        ],
      ),
    );
    if (open != true || !mounted || transferring) return;
    transferring = true;
    final token = CancelToken();
    cancel = token;
    setState(() {
      busy = true;
      percent = 0;
    });
    try {
      final path = await _updateChannel.invokeMethod<String>('updateCache');
      if (path == null) throw const UpdateFailure('updateUnavailable');
      if (!mounted) return;
      await StockApi().downloadUpdate(
        flavor: result.flavor!,
        target: File(path),
        cancel: token,
        progress: (value) {
          final next = (value * 100).floor();
          if (mounted && percent != next) setState(() => percent = next);
        },
      );
      if (!mounted || token.isCancelled) return;
      final outcome = await _updateChannel.invokeMethod<String>(
        'installVerified',
        result.version,
      );
      message = switch (outcome) {
        'opened' => 'updateOpened',
        'permission' => 'updatePermission',
        'incompatible' => 'updateIncompatible',
        _ => 'updateUnavailable',
      };
    } on UpdateFailure catch (e) {
      message = e.key;
    } catch (_) {
      message = 'updateUnavailable';
    } finally {
      transferring = false;
      cancel = null;
      if (mounted) {
        setState(() {
          busy = false;
          percent = null;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    if (!Platform.isAndroid) return const SizedBox.shrink();
    final s = AppStrings.of(context);
    final key =
        message ??
        switch (status) {
          AppUpdateStatus.unavailable => 'updateUnavailable',
          AppUpdateStatus.current => 'updateCurrent',
          AppUpdateStatus.incompatible => 'updateIncompatible',
          AppUpdateStatus.available => 'updateAvailable',
          null => null,
        };
    return ListTile(
      leading: const Icon(Icons.system_update_outlined),
      title: Text(s['updateCheck']),
      subtitle: percent != null
          ? Text("${s['updateInstall']} · $percent %")
          : key == null
          ? null
          : Text(s[key]),
      trailing: busy
          ? SizedBox.square(
              dimension: 20,
              child: CircularProgressIndicator(
                strokeWidth: 2,
                value: percent == null || percent == 100
                    ? null
                    : percent! / 100,
              ),
            )
          : const Icon(Icons.chevron_right),
      enabled: !busy,
      onTap: busy ? null : _run,
    );
  }
}
