
<invoke name="Read">
<parameter name="file_path">/home/runner/work/dynamic-rounding/dynamic-rounding/chrome-extension/core/ladder.js</parameter>
</invoke>

<invoke name="Grep">
<parameter name="pattern">function pureNumberSpan|function getIdentifierMaskedRanges|function findAddressRanges|function matchIdentifierShape|function findIdentifiers</parameter>
<parameter name="path">/home/runner/work/dynamic-rounding/dynamic-rounding/chrome-extension/core</parameter>
<parameter name="output_mode">content</parameter>
<parameter name="-n">true</parameter>
<parameter name="-A">12</parameter>
</invoke>

<invoke name="Grep">
<parameter name="pattern">classifyTableCell|classifyCell\(</parameter>
<parameter name="path">/home/runner/work/dynamic-rounding/dynamic-rounding/chrome-extension/content.js</parameter>
<parameter name="output_mode">content</parameter>
<parameter name="-n">true</parameter>
</invoke>
