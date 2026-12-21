import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';

import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import 'app_strings.dart';
import 'app_update_policy.dart';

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

Future<AppUpdateStatus> _check() async {
  try {
    final installed = await _updateChannel.invokeMapMethod<Object?, Object?>(
      'installed',
    );
    if (installed == null) return AppUpdateStatus.incompatible;
    final package = installed['package'];
    final flavor = updateFlavor(package is String ? package : null);
    if (flavor == null) return AppUpdateStatus.incompatible;
    return evaluateAppUpdate(installed, await _readManifest(flavor));
  } catch (_) {
    return AppUpdateStatus.unavailable;
  }
}

class AppUpdateCheck extends StatefulWidget {
  const AppUpdateCheck({super.key});

  @override
  State<AppUpdateCheck> createState() => _AppUpdateCheckState();
}

class _AppUpdateCheckState extends State<AppUpdateCheck> {
  bool busy = false;
  AppUpdateStatus? status;

  Future<void> _run() async {
    final s = AppStrings.of(context);
    setState(() => busy = true);
    final result = await _check();
    if (!mounted) return;
    setState(() {
      busy = false;
      status = result;
    });
    if (result != AppUpdateStatus.available) return;
    final open = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: Text(s['updateAvailable']),
        content: Text(s['updateBrowserExplanation']),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: Text(MaterialLocalizations.of(context).cancelButtonLabel),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(context, true),
            child: Text(s['updateOpenBrowser']),
          ),
        ],
      ),
    );
    if (open != true || !mounted) return;
    try {
      if (await _updateChannel.invokeMethod<bool>('openOfficialDownload') ==
          true) {
        return;
      }
    } catch (_) {
      // No available browser; never try another origin or launch an installer.
    }
    if (mounted) setState(() => status = AppUpdateStatus.unavailable);
  }

  @override
  Widget build(BuildContext context) {
    if (!Platform.isAndroid) return const SizedBox.shrink();
    final s = AppStrings.of(context);
    final key = switch (status) {
      AppUpdateStatus.unavailable => 'updateUnavailable',
      AppUpdateStatus.current => 'updateCurrent',
      AppUpdateStatus.incompatible => 'updateIncompatible',
      AppUpdateStatus.available => 'updateAvailable',
      null => null,
    };
    return ListTile(
      leading: const Icon(Icons.system_update_outlined),
      title: Text(s['updateCheck']),
      subtitle: key == null ? null : Text(s[key]),
      trailing: busy
          ? const SizedBox.square(
              dimension: 20,
              child: CircularProgressIndicator(strokeWidth: 2),
            )
          : const Icon(Icons.chevron_right),
      enabled: !busy,
      onTap: busy ? null : _run,
    );
  }
}
