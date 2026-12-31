import 'dart:async';
import 'package:flutter_test/flutter_test.dart';
import 'package:semel_stock/core/catalog_cache.dart';
import 'package:semel_stock/stock_api.dart';
import 'package:sqflite_common_ffi/sqflite_ffi.dart';

class SampleStock extends StockApi {
  SampleStock() : super(baseUrl:'https://local.test');
  final pages=<int>[];
  Completer<void>? pause;
  @override
  Future<dynamic> call(String path,{Object? input,bool mutation=false}) async {
    expect(path,'inventory.products');
    final params=input as Map;
    final offset=params['offset'] as int;
    final size=params['limit'] as int;
    if(size>100) throw ArgumentError('server limit');
    pages.add(offset);
    await pause?.future;
    return List.generate((206-offset).clamp(0,size),(i)=>{
      'id':'item-${offset+i}', 'code':'T-${offset+i}', 'active':true,
    });
  }
}
void main(){
  sqfliteFfiInit();
  databaseFactory=databaseFactoryFfi;
  late SampleStock api;
  late CatalogCache cache;
  setUp(()async {
    api=SampleStock();
    api.identifyOperator('first');
    cache=await CatalogCache.open(path:inMemoryDatabasePath);
    api.attachCatalogCache(cache);
  });
  tearDown(()async{await cache.close();});
  test('late database open keeps the account, 206 products fit in three valid requests',()async{
    expect(await api.syncCatalog(pageSize:200),206);
    expect(api.pages,[0,100,200]);
    expect(await cache.count(),206);
    expect(await cache.lastSync(),isNotNull);
    expect((await cache.search('',offset:200,limit:10)).length,6);
  });
  test('account change stops pagination and does not mark the next account as synced',()async{
    api.pause=Completer<void>();
    final done=api.syncCatalog();
    api.identifyOperator('second');
    api.pause!.complete();
    expect(await done,0);
    expect(await cache.count(),0);
    expect(await cache.lastSync(),isNull);
    expect(api.pages,[0]);
  });
  test('an interrupted sync may cache a page but cannot claim completion',()async{
    expect(await api.syncCatalog(maxPages:1),100);
    expect(await cache.lastSync(),isNull);
  });
}
