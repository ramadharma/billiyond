import plistlib
from pathlib import Path
import sys
from uuid import uuid4

endpoint = 'https://billiyond.pages.dev/api/shortcut/transaction'
actions = []

def action(name, **parameters):
    identifier = str(uuid4()).upper()
    parameters['UUID'] = identifier
    actions.append({
        'WFWorkflowActionIdentifier': 'is.workflow.actions.' + name,
        'WFWorkflowActionParameters': parameters,
    })
    return {'Type': 'ActionOutput', 'OutputUUID': identifier}

def attachment(value):
    return {'WFSerializationType': 'WFTextTokenAttachment', 'Value': value}

def text(*parts):
    pieces = ''
    references = {}
    for part in parts:
        if isinstance(part, str):
            pieces += part
        else:
            position = len(pieces.encode('utf-16-le')) // 2
            references['{%d, 1}' % position] = part
            pieces += '\ufffc'
    return {'WFSerializationType': 'WFTextTokenString',
            'Value': {'string': pieces, 'attachmentsByRange': references}}

def dictionary(values, numbers=()):
    return {'WFSerializationType': 'WFDictionaryFieldValue',
            'Value': {'WFDictionaryFieldValueItems': [
                {'WFItemType': 3 if key in numbers else 0, 'WFKey': text(key), 'WFValue': value}
                for key, value in values.items()
            ]}}

def value_in(source, key):
    return action('getvalueforkey', WFInput=attachment(source), WFDictionaryKey=key)

def choose(source, key, prompt):
    return action('choosefromlist', WFInput=attachment(value_in(source, key)),
                  WFChooseFromListActionPrompt=prompt)

def ask(prompt, input_type='Text'):
    return action('ask', WFAskActionPrompt=prompt, WFInputType=input_type, WFAllowsMultilineText=False)

def start_if(value, equals):
    group = str(uuid4()).upper()
    # Dictionary lookups and list selections can have an unspecified output type.
    comparison_text = action('gettext', WFTextActionText=text(value))
    action('conditional', GroupingIdentifier=group, WFControlFlowMode=0, WFCondition=4,
           WFInput={'Type': 'Variable', 'Variable': attachment(comparison_text)},
           WFConditionalActionString=equals)
    return group

def otherwise(group):
    action('conditional', GroupingIdentifier=group, WFControlFlowMode=1)

def end_if(group):
    result = action('conditional', GroupingIdentifier=group, WFControlFlowMode=2)
    return {**result, 'OutputName': 'If Result'}

def save(fields, **extra):
    data = {**fields, **extra}
    return action('downloadurl', WFURL=endpoint, WFHTTPMethod='POST', WFHTTPHeaders=headers,
                  WFHTTPBodyType='JSON', WFJSONValues=dictionary(data, numbers=('amount', 'received', 'fee')))

key = action('gettext', WFTextActionText='GANTI_DENGAN_ACCESS_KEY_BILLIYOND')
headers = dictionary({'Authorization': text('Bearer ', key)})
options = action('downloadurl', WFURL=endpoint + '?version=2', WFHTTPMethod='GET', WFHTTPHeaders=headers)
kind = choose(options, 'types', '📒 Jenis transaksi')
wallet = choose(options, 'wallets', '👛 Pilih wallet')
amount = ask('💵 Nominal dalam mata uang wallet', 'Number')
transfer = start_if(kind, text('Transfer'))
destination = choose(options, 'wallets', '➡️ Wallet tujuan')
currencies = value_in(options, 'walletCurrencies')
source_currency = value_in(currencies, text(wallet))
destination_currency = value_in(currencies, text(destination))
same_currency = start_if(source_currency, text(destination_currency))
action('number', WFNumberActionNumber='0')
otherwise(same_currency)
ask(text('💱 Nominal yang diterima dalam ', destination_currency), 'Number')
received = end_if(same_currency)
fee = action('ask', WFAskActionPrompt='💸 Biaya transfer (opsional, 0 jika gratis)', WFInputType='Number',
             WFAskActionDefaultAnswerNumber=0, WFAskActionAllowsDecimalNumbers=True,
             WFAskActionAllowsNegativeNumbers=False)
transfer_name = ask('✏️ Nama transfer')
save({'type': text(kind), 'wallet': text(wallet), 'amount': text(amount), 'name': text(transfer_name)},
     to=text(destination), received=text(received), fee=text(fee))
otherwise(transfer)
category = choose(options, text(kind), '🏷️ Pilih kategori')
name = ask('✏️ Nama transaksi')
budget_question = start_if(value_in(value_in(options, 'budgetQuestion'), text(kind)), 'yes')
choose(options, 'budgetChoices', '💞 Masuk date budget?')
otherwise(budget_question)
action('gettext', WFTextActionText='Tidak')
budget = end_if(budget_question)
save({'type': text(kind), 'wallet': text(wallet), 'amount': text(amount), 'name': text(name)},
     category=text(category), budget=text(budget))
result = end_if(transfer)
action('notification', WFNotificationActionTitle='✅ Billiyond',
       WFNotificationActionBody=text(value_in(result, 'message')), WFNotificationActionSound=False)
shortcut = {
    'WFWorkflowName': 'Catat Transaksi Billiyond v2.2',
    'WFWorkflowClientVersion': '3036.0.4',
    'WFWorkflowMinimumClientVersion': 900,
    'WFWorkflowMinimumClientVersionString': '900',
    'WFWorkflowIcon': {'WFWorkflowIconGlyphNumber': 59511, 'WFWorkflowIconStartColor': 2071128575},
    'WFWorkflowTypes': [],
    'WFWorkflowInputContentItemClasses': [],
    'WFWorkflowImportQuestions': [],
    'WFWorkflowActions': actions,
}
with Path(sys.argv[1]).open('wb') as output:
    plistlib.dump(shortcut, output, fmt=plistlib.FMT_XML)
