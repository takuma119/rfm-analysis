import json
import urllib.request
import sys

try:
    response = urllib.request.urlopen('http://localhost:8000/report/latest')
    data = json.loads(response.read().decode('utf-8'))
    
    print("✅ API Response Keys:", list(data.keys()))
    print()
    
    # Check SHAP importance
    shap_importance = data.get('shap_importance', {})
    print(f"✅ SHAP Importance available: {bool(shap_importance)}")
    if shap_importance:
        for model, items in list(shap_importance.items())[:2]:
            print(f"   - {model}: {len(items)} features")
            if items:
                print(f"     Top feature: {items[0]['feature']} (importance: {items[0]['importance']:.4f})")
    print()
    
    # Check SHAP values
    shap_values = data.get('shap_values', {})
    print(f"✅ SHAP Values available: {bool(shap_values)}")
    if shap_values:
        for model, samples in list(shap_values.items())[:2]:
            print(f"   - {model}: {len(samples)} samples")
    print()
    
    # Check SHAP images
    shap_images = data.get('shap_images', {})
    print(f"✅ SHAP Images available: {bool(shap_images)}")
    if shap_images:
        print(f"   - Summary: {shap_images.get('summary', 'None')}")
        print(f"   - Beeswarm: {shap_images.get('beeswarm', 'None')}")
        if shap_images.get('models'):
            print(f"   - Model-specific: {list(shap_images['models'].keys())}")
    
    print("\n✅ All data loaded successfully!")
    
except Exception as e:
    print(f"❌ Error: {e}", file=sys.stderr)
    sys.exit(1)
