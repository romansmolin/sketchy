#!/bin/bash

# Verify Public API compliance
# This script checks that all cross-slice imports use public APIs (index.ts)

echo "🔍 Checking for Public API violations..."
echo ""

violations=0

# Check for deep imports from features (excluding internal imports within the same slice)
echo "Checking features..."
while IFS= read -r line; do
  file=$(echo "$line" | cut -d':' -f1)
  import=$(echo "$line" | cut -d':' -f2-)

  # Extract the feature being imported and the file doing the import
  imported_feature=$(echo "$import" | sed -E "s/.*from '@\/features\/([^\/]+).*/\1/")
  importing_file_feature=$(echo "$file" | sed -E "s/.*features\/([^\/]+).*/\1/")

  # Only flag if importing from a different feature
  if [ "$imported_feature" != "$importing_file_feature" ]; then
    echo "❌ $file"
    echo "   $import"
    ((violations++))
  fi
done < <(grep -r "from '@/features/[^'\"]*/" src/ 2>/dev/null | grep -v "from '@/features/[^/]*'" | grep -v node_modules | grep -v "\.next" || true)

# Check for deep imports from entities
echo ""
echo "Checking entities..."
while IFS= read -r line; do
  file=$(echo "$line" | cut -d':' -f1)
  import=$(echo "$line" | cut -d':' -f2-)

  # Extract the entity being imported and the file doing the import
  imported_entity=$(echo "$import" | sed -E "s/.*from '@\/entities\/([^\/]+).*/\1/")
  importing_file_entity=$(echo "$file" | sed -E "s/.*entities\/([^\/]+).*/\1/")

  # Only flag if importing from a different entity
  if [ "$imported_entity" != "$importing_file_entity" ]; then
    echo "❌ $file"
    echo "   $import"
    ((violations++))
  fi
done < <(grep -r "from '@/entities/[^'\"]*/" src/ 2>/dev/null | grep -v "from '@/entities/[^/]*'" | grep -v node_modules | grep -v "\.next" || true)

# Check for deep imports from widgets
echo ""
echo "Checking widgets..."
while IFS= read -r line; do
  file=$(echo "$line" | cut -d':' -f1)
  import=$(echo "$line" | cut -d':' -f2-)

  # Extract the widget being imported and the file doing the import
  imported_widget=$(echo "$import" | sed -E "s/.*from '@\/widgets\/([^\/]+).*/\1/")
  importing_file_widget=$(echo "$file" | sed -E "s/.*widgets\/([^\/]+).*/\1/")

  # Only flag if importing from a different widget
  if [ "$imported_widget" != "$importing_file_widget" ]; then
    echo "❌ $file"
    echo "   $import"
    ((violations++))
  fi
done < <(grep -r "from '@/widgets/[^'\"]*/" src/ 2>/dev/null | grep -v "from '@/widgets/[^/]*'" | grep -v node_modules | grep -v "\.next" || true)

echo ""
echo "═══════════════════════════════════════════════"
if [ $violations -eq 0 ]; then
  echo "✅ No Public API violations found!"
  exit 0
else
  echo "❌ Found $violations violation(s)"
  echo ""
  echo "Fix by using public API imports:"
  echo "  ✅ import { Component } from '@/features/feature-name'"
  echo "  ❌ import { Component } from '@/features/feature-name/ui/component'"
  exit 1
fi
