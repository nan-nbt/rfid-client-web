import java.io.BufferedReader;
import java.io.BufferedWriter;
import java.io.InputStreamReader;
import java.io.OutputStreamWriter;
import java.nio.charset.StandardCharsets;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.util.ArrayList;
import java.util.Base64;
import java.util.List;
import java.util.Locale;

class OracleBarcodeBridge {
  private static final int MAX_CODES_PER_QUERY = 500;
  private static final int MAX_ROWS_PER_QUERY = 2000;
  private static final int MAX_TOTAL_ROWS = 2000;
  private static final String[] COLUMN_NAMES = {
    "barcode", "productionDate", "spec", "specVersion", "article", "size", "lr",
    "scanTime", "inOut", "stock", "position", "inOutDate", "rfidCode", "dem"
  };

  public static void main(String[] args) throws Exception {
    try (BufferedReader input = new BufferedReader(new InputStreamReader(System.in, StandardCharsets.UTF_8));
         BufferedWriter output = new BufferedWriter(new OutputStreamWriter(System.out, StandardCharsets.UTF_8))) {
      String line;
      while ((line = input.readLine()) != null) {
        String[] fields = line.split("\\t", -1);
        String requestId = fields.length == 0 ? "" : fields[0];
        try {
          List<String[]> rows = query(fields);
          output.write(requestId + "\t" + toJson(rows));
        } catch (Exception error) {
          output.write(requestId + "\t{\"error\":\"Oracle barcode lookup failed\"}");
        }
        output.newLine();
        output.flush();
      }
    }
  }

  private static List<String[]> query(String[] fields) throws Exception {
    if (fields.length < 5) throw new IllegalArgumentException("Invalid request.");
    String brandNo = decode(fields[1]);
    String factNo = decode(fields[2]);
    String lookupType = fields[3];
    int valueCount = Integer.parseInt(fields[4]);
    if (brandNo.isBlank() || factNo.isBlank() || !(lookupType.equals("barcode") || lookupType.equals("rfidCode")) || valueCount < 1 || valueCount > MAX_CODES_PER_QUERY || fields.length != valueCount + 5) {
      throw new IllegalArgumentException("Invalid barcode lookup scope.");
    }

    List<String> values = new ArrayList<>(valueCount);
    for (int index = 0; index < valueCount; index++) {
      String value = decode(fields[index + 5]);
      if (lookupType.equals("barcode") ? value.isBlank() || value.length() > 256 : !value.matches("[0-9A-F]{20}")) {
        throw new IllegalArgumentException("Invalid barcode lookup value.");
      }
      values.add(value);
    }

    List<String[]> rows = new ArrayList<>();
    String serviceName = System.getenv("DB_SERVICE_NAME");
    String databaseIdentifier = serviceName == null || serviceName.isBlank() ? requiredEnvironment("DB_SID") : serviceName;
    String jdbcUrl = serviceName == null || serviceName.isBlank()
      ? "jdbc:oracle:thin:@" + requiredEnvironment("DB_HOST") + ":" + requiredEnvironment("DB_PORT") + ":" + databaseIdentifier
      : "jdbc:oracle:thin:@//" + requiredEnvironment("DB_HOST") + ":" + requiredEnvironment("DB_PORT") + "/" + databaseIdentifier;

    try (Connection connection = DriverManager.getConnection(jdbcUrl, requiredEnvironment("DB_USERNAME"), requiredEnvironment("DB_PASSWORD"))) {
      connection.setReadOnly(true);
      int start = 0;
      while (start < values.size() && rows.size() < MAX_TOTAL_ROWS) {
        List<String> batch = lookupType.equals("rfidCode") ? values.subList(start, Math.min(start + MAX_CODES_PER_QUERY, values.size())) : values;
        int remainingRows = MAX_TOTAL_ROWS - rows.size();
        String barcodeFilter = lookupType.equals("barcode") ? "BAR_NO = ?" : "RFID_CODE IN (" + placeholders(batch.size()) + ") OR RFID_CODE IN (" + placeholders(batch.size()) + ")";
        String sql = "SELECT * FROM (SELECT BAR_NO, PRO_DATE, SPEC_NO, SPEC_VERSION, ARTIC_NO, SIZE_NO, LR_MK, SCAN_TIME, "
          + "INOUT_NO, STOCK_NO, POS_NO, INOUT_DATE, RFID_CODE, DEM_MK FROM DEV_BARNO "
          + "WHERE BRAND_NO = ? AND FACT_NO = ? AND (" + barcodeFilter + ") "
          + "ORDER BY BAR_NO) WHERE ROWNUM <= " + Math.min(MAX_ROWS_PER_QUERY, remainingRows);

        try (PreparedStatement statement = connection.prepareStatement(sql)) {
          statement.setFetchSize(Math.min(batch.size() * 4, 200));
          statement.setString(1, brandNo);
          statement.setString(2, factNo);
          int parameter = 3;
          for (String value : batch) statement.setString(parameter++, value);
          if (lookupType.equals("rfidCode")) {
            for (String value : batch) statement.setString(parameter++, value.toLowerCase(Locale.ROOT));
          }
          try (ResultSet result = statement.executeQuery()) {
            while (result.next()) {
              String[] row = new String[COLUMN_NAMES.length];
              for (int index = 0; index < row.length; index++) row[index] = result.getString(index + 1);
              rows.add(row);
              if (rows.size() == MAX_TOTAL_ROWS) break;
            }
          }
        }
        start += MAX_CODES_PER_QUERY;
      }
    }
    return rows;
  }

  private static String placeholders(int count) {
    return String.join(",", java.util.Collections.nCopies(count, "?"));
  }

  private static String requiredEnvironment(String name) {
    String value = System.getenv(name);
    if (value == null || value.isBlank()) throw new IllegalStateException("Missing " + name + ".");
    return value;
  }

  private static String decode(String value) {
    return new String(Base64.getDecoder().decode(value), StandardCharsets.UTF_8);
  }

  private static String toJson(List<String[]> rows) {
    StringBuilder json = new StringBuilder("[");
    for (int rowIndex = 0; rowIndex < rows.size(); rowIndex++) {
      if (rowIndex > 0) json.append(',');
      json.append('{');
      String[] row = rows.get(rowIndex);
      for (int columnIndex = 0; columnIndex < row.length; columnIndex++) {
        if (columnIndex > 0) json.append(',');
        json.append('"').append(COLUMN_NAMES[columnIndex]).append("\":");
        if (row[columnIndex] == null) json.append("null");
        else appendJsonString(json, row[columnIndex]);
      }
      json.append('}');
    }
    return json.append(']').toString();
  }

  private static void appendJsonString(StringBuilder json, String value) {
    json.append('"');
    for (int index = 0; index < value.length(); index++) {
      char character = value.charAt(index);
      switch (character) {
        case '"' -> json.append("\\\"");
        case '\\' -> json.append("\\\\");
        case '\b' -> json.append("\\b");
        case '\f' -> json.append("\\f");
        case '\n' -> json.append("\\n");
        case '\r' -> json.append("\\r");
        case '\t' -> json.append("\\t");
        default -> {
          if (character < 0x20) json.append(String.format("\\u%04x", (int) character));
          else json.append(character);
        }
      }
    }
    json.append('"');
  }
}
