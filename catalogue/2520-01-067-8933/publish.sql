-- Approved pair. Replace only the old 5766 supplier cover. CMS galleries are keyed by
-- stock code, so each attachment has its own row with the same image bytes.
-- Input is a single webp image validated by its SHA-256 below.
SET LOCAL lock_timeout = '4s';
SET LOCAL statement_timeout = '20s';
SET LOCAL search_path = pg_catalog, public;
DO $item$
DECLARE
  nsn_code constant text := '2520-01-067-8933';
  product_code constant text := '2520010678933';
  digest constant text := 'd1d9c7ffa516ec059fc4481f41d1a97582f221d6d3fb492b640500feb19b19ca';
  file_name constant text := 'semel-2520-01-067-8933.webp';
  file_key constant text := 'cms/' || left(digest,16) || '-' || file_name;
  payload text;
  product_row public.products%ROWTYPE;
  media_row public.media%ROWTYPE;
  media_id_new uuid := gen_random_uuid();
  gallery text;
  upper_product public.products%ROWTYPE;
  upper_gallery text;
  upper_filename constant text := 'semel-2520-01-061-5766.webp';
  upper_key constant text := 'cms/' || left(digest,16) || '-' || upper_filename;
BEGIN
  SELECT image INTO STRICT payload FROM pg_temp.semel_image;
  IF payload IS NULL OR encode(sha256(decode(payload,'base64')),'hex') <> digest THEN
    RAISE EXCEPTION 'Incorrect catalogue photo';
  END IF;
  LOCK TABLE public.products IN SHARE ROW EXCLUSIVE MODE;
  SELECT * INTO STRICT upper_product FROM public.products
    WHERE regexp_replace(nsn, '[^0-9]', '', 'g') = '2520010615766';
  IF NOT upper_product.active OR upper_product.code <> '2520010615766' THEN
    RAISE EXCEPTION 'Upper product changed';
  END IF;
  upper_gallery := 'produit-' || coalesce(upper_product.stock_code, upper_product.code);
  BEGIN
    SELECT * INTO STRICT product_row FROM public.products
      WHERE regexp_replace(nsn, '[^0-9]', '', 'g') = product_code OR code IN (product_code, nsn_code)
         OR stock_code IN (product_code, nsn_code) OR part_number = '12253630';
    IF NOT product_row.active OR regexp_replace(coalesce(product_row.nsn,''), '[^0-9]', '', 'g') <> product_code THEN
      RAISE EXCEPTION 'Existing inactive or conflicting reference. Review required';
    END IF;
  EXCEPTION WHEN no_data_found THEN
    IF NOT EXISTS (SELECT 1 FROM public.product_categories WHERE slug = 'diger-urunler') THEN
      RAISE EXCEPTION 'Missing catalogue category';
    END IF;
    INSERT INTO public.products(code, nsn, part_number, category, platform, category_slugs,
      name_tr,name_fr,name_en,name_ar,name_ru,name_uk,spec_tr,spec_fr,spec_en,spec_ar,spec_ru,spec_uk,active,sort_order)
    VALUES(product_code, nsn_code, '12253630', 'transmission', 'Diğer Ürünler', ARRAY['diger-urunler'],
      'Araç cer tertibatı', 'Réducteur final de véhicule', 'Vehicular final drive',
      'مجموعة التخفيض النهائي للمركبة', 'Бортовой редуктор транспортного средства', 'Бортовий редуктор транспортного засобу',
      'Güç aktarma sisteminin son kademesi. Uyumluluk kontrolü için araç modelini ve parça referansını belirtin. Görsel, SEMEL etiketinin temsili uygulamasıdır.',
      'Dernier étage de la transmission. Indiquez le modèle du véhicule et la référence de la pièce pour vérifier la compatibilité. Photo retouchée pour illustrer le marquage SEMEL.',
      'Final stage of the vehicle drivetrain. Please provide the vehicle model and part reference to check compatibility. Image edited to illustrate SEMEL labelling.',
      'المرحلة الأخيرة من منظومة نقل الحركة. يرجى تحديد طراز المركبة ومرجع القطعة للتحقق من التوافق. عُدّلت الصورة لتوضيح ملصق SEMEL.',
      'Конечная ступень трансмиссии. Для проверки совместимости укажите модель машины и номер детали. Фотография отредактирована для демонстрации маркировки SEMEL.',
      'Кінцевий ступінь трансмісії. Для перевірки сумісності вкажіть модель машини й номер деталі. Фото відредаговано для демонстрації маркування SEMEL.',
      true, (SELECT coalesce(max(sort_order),0)+1 FROM public.products)) RETURNING * INTO product_row;
  END;
  gallery := 'produit-' || coalesce(product_row.stock_code, product_row.code);
  IF EXISTS (SELECT 1 FROM public.products p WHERE p.id <> product_row.id
       AND 'produit-' || coalesce(p.stock_code,p.code) = gallery) THEN
    RAISE EXCEPTION 'Ambiguous gallery';
  END IF;
  IF EXISTS (SELECT 1 FROM public.products p WHERE p.id <> upper_product.id
      AND 'produit-' || coalesce(p.stock_code,p.code) = upper_gallery) THEN
    RAISE EXCEPTION 'Ambiguous gallery';
  END IF;
  SELECT * INTO media_row FROM public.media WHERE storage_key = upper_key;
  IF FOUND THEN
    IF media_row.folder IS DISTINCT FROM upper_gallery OR media_row.url <> '/media/'||media_row.id::text
      OR NOT EXISTS (SELECT 1 FROM public.media_blobs WHERE media_id = media_row.id AND data_base64 = payload) THEN
      RAISE EXCEPTION 'Existing upper media differs';
    END IF;
  ELSE
    INSERT INTO public.media(id,storage_key,url,filename,content_type,size,width,height,folder,
      alt_tr,alt_fr,alt_en,alt_ar,alt_ru,alt_uk)
    VALUES(media_id_new,upper_key,'/media/'||media_id_new::text,upper_filename,'image/webp',
      octet_length(decode(payload,'base64')),1086,1448,upper_gallery,
      'Üstte 2520-01-061-5766 · SEMEL etiket örneği', 'En haut, 2520-01-061-5766 · Illustration du marquage SEMEL',
      'Top, 2520-01-061-5766 · SEMEL marking preview', 'في الأعلى 2520-01-061-5766 · نموذج ملصق SEMEL',
      'Сверху 2520-01-061-5766 · Пример маркировки SEMEL', 'Зверху 2520-01-061-5766 · Приклад маркування SEMEL');
    INSERT INTO public.media_blobs(media_id,data_base64,content_type) VALUES(media_id_new,payload,'image/webp');
    media_id_new := gen_random_uuid();
  END IF;
  -- A non-empty SEMEL cover also suppresses fallback photos. ProductDetail
  -- omits any gallery entry with that same URL. Keep unrelated assets intact.
  SELECT * INTO STRICT media_row FROM public.media WHERE storage_key=upper_key;
  IF nullif(btrim(upper_product.image_key),'') IS NULL OR
      upper_product.image_key='/images/products/kkairis-nsn-2520-01-061-5766.jpg' THEN
    UPDATE public.products SET image_key=media_row.url, updated_at=now()
      WHERE id=upper_product.id;
  ELSIF upper_product.image_key IS DISTINCT FROM media_row.url THEN
    RAISE EXCEPTION 'Upper cover was edited separately, review required';
  END IF;
  SELECT * INTO media_row FROM public.media WHERE storage_key = file_key;
  IF FOUND THEN
    IF media_row.folder IS DISTINCT FROM gallery OR media_row.url <> '/media/'||media_row.id::text OR
       NOT EXISTS(SELECT 1 FROM public.media_blobs WHERE media_id = media_row.id AND data_base64 = payload) THEN
      RAISE EXCEPTION 'Existing media differs';
    END IF;
    RETURN;
  END IF;
  INSERT INTO public.media(id,storage_key,url,filename,content_type,size,width,height,folder,
    alt_tr,alt_fr,alt_en,alt_ar,alt_ru,alt_uk)
  VALUES(media_id_new,file_key,'/media/'||media_id_new::text,file_name,'image/webp',
    octet_length(decode(payload,'base64')),1086,1448,gallery,
    'Altta 2520-01-067-8933 · SEMEL etiket örneği', 'En bas, 2520-01-067-8933 · Exemple de marquage SEMEL',
    'Bottom, 2520-01-067-8933 · SEMEL marking preview', 'مجموعة التخفيض النهائي · نموذج ملصق SEMEL',
    'Бортовые редукторы · Пример маркировки SEMEL', 'Бортові редуктори · Приклад маркування SEMEL')
  RETURNING * INTO media_row;
  INSERT INTO public.media_blobs(media_id,data_base64,content_type) VALUES(media_id_new,payload,'image/webp');
  -- Preserve a previously selected cover and add our image to its gallery.
  UPDATE public.products SET image_key = media_row.url, updated_at = now()
    WHERE id = product_row.id AND nullif(btrim(image_key),'') IS NULL;
END $item$;
